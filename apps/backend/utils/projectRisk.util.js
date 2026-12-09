/**
 * Pure calculations from GM-AI-001 v2.1 (no database access).
 *
 * Every function returns `null` when its result is not available (N/A). Missing
 * data is never turned into 0, a denominator of 0 returns N/A, and a composite
 * never re-weights the components it does have (sections 2 and 3). Every
 * intermediate value stays a float64; rounding happens only when a band is read.
 */
import {
  BLOCKER_SEVERITY_POINTS,
  DEFAULT_BLOCKER_SEVERITY,
  DELAY_BANDS,
  DELAY_WEIGHTS,
  DEPENDENCY_WEIGHTS,
  HEALTH_WEIGHTS,
  MILESTONE_LATE_PENALTY_PER_DAY,
  RESOURCE_UTILISATION,
  RISK_BANDS,
  RISK_SCORE_WEIGHTS,
  SCHEDULE_HEALTH_WEIGHTS,
  ALERT_THRESHOLDS,
  WEIGHT_TOLERANCE,
} from "../constants/alert.constants.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const utcDay = (date) => Math.floor(new Date(date).getTime() / DAY_MS);

/** Whole UTC calendar days until the due date. 0 on the due day, negative after it. */
export const daysUntil = (dueDate, now = new Date()) => utcDay(dueDate) - utcDay(now);

/** Whole UTC calendar days from `from` to `to`. Positive when `to` is later. */
const daysBetween = (from, to) => utcDay(to) - utcDay(from);

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const isOpenTask = (task) =>
  !task.isDeleted && task.status !== "DONE" && task.status !== "CANCELLED";
const clamp100 = (value) => Math.min(100, Math.max(0, value));
// Band boundaries are checked to two decimals (section 2).
const round2 = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

/** Throws unless the weights sum to 1 within WEIGHT_TOLERANCE (section 2). */
export const assertWeightsSum = (weights) => {
  const sum = Object.values(weights).reduce((total, weight) => total + weight, 0);
  if (Math.abs(sum - 1) > WEIGHT_TOLERANCE) {
    throw new Error(`Model weights must sum to 1.0000 (got ${sum})`);
  }
};

/**
 * Weighted sum of 0-100 values. Asserts the weight sum first, clamps each value
 * to [0, 100], and returns null if ANY value is N/A: the remaining weights are
 * never redistributed.
 */
const weightedSum = (weights, values) => {
  assertWeightsSum(weights);
  let total = 0;
  for (const [key, weight] of Object.entries(weights)) {
    if (!isNumber(values[key])) return null;
    total += weight * clamp100(values[key]);
  }
  return total;
};

// ---------------------------------------------------------------- Resource (3.4)

/** U = effort / capacity x 100. N/A without verified capacity and effort, or capacity <= 0. */
export const resourceUtilisation = (capacity, effort) => {
  if (!isNumber(capacity) || !isNumber(effort) || capacity <= 0 || effort < 0) return null;
  return (effort * 100) / capacity;
};

/** Resource Constraint Risk from the utilisation ratio (continuous piecewise function). */
export const resourceConstraintRisk = (utilisation) => {
  if (!isNumber(utilisation)) return null;
  const { OPTIMAL_MAX, FULL_MAX, OVERLOAD_MAX } = RESOURCE_UTILISATION;
  if (utilisation <= OPTIMAL_MAX) return 0;
  if (utilisation <= FULL_MAX) return (utilisation - OPTIMAL_MAX) * 2;
  if (utilisation <= OVERLOAD_MAX) return 30 + (utilisation - FULL_MAX) * 2.5;
  return Math.min(100, 80 + (utilisation - OVERLOAD_MAX));
};

/** Resource Health = 100 - Resource Constraint Risk. */
export const resourceHealth = (risk) => (isNumber(risk) ? 100 - risk : null);

/**
 * Resource Constraint Risk for a project from its verified available capacity (C)
 * and assigned effort (E). Task counts are never a proxy for either.
 */
export const projectResourceConstraintRisk = (project) =>
  resourceConstraintRisk(resourceUtilisation(project?.availableCapacity, project?.assignedEffort));

// ---------------------------------------------------------------- Schedule (3.1)

const isEligibleScheduleTask = (task) =>
  !task.isDeleted && task.status !== "CANCELLED" && Boolean(task.startDate) && Boolean(task.dueDate);

const percent = (part, whole) => (whole > 0 ? (part / whole) * 100 : null);

/**
 * OTCR, SAS and SVS for the tasks that have confirmed start and due dates.
 * Tasks without `dueDate` are excluded from every denominator. `completedAt` is
 * the actual completion date; `forecastCompletionDate` is optional.
 *
 * @returns {{ otcr: number|null, sas: number|null, svs: number|null, doneCount: number, activeCount: number }}
 */
export const scheduleComponents = (tasks = [], now = new Date()) => {
  const eligible = tasks.filter(isEligibleScheduleTask);
  const done = eligible.filter((t) => t.status === "DONE");
  const active = eligible.filter((t) => t.status !== "DONE");

  const doneWithDates = done.filter((t) => t.completedAt);
  const onTime = doneWithDates.filter((t) => new Date(t.completedAt) <= new Date(t.dueDate));
  const otcr = percent(onTime.length, doneWithDates.length);

  const overdue = active.filter((t) => daysUntil(t.dueDate, now) < 0);
  const oatr = percent(overdue.length, active.length);
  const sas = oatr === null ? null : Math.max(0, 100 - oatr);

  const variances = eligible
    .map((task) => {
      const end = task.completedAt ?? task.forecastCompletionDate;
      if (!end) return null;
      const planned = Math.max(1, daysBetween(task.startDate, task.dueDate));
      return Math.max(0, (daysBetween(task.dueDate, end) / planned) * 100);
    })
    .filter(isNumber);
  const svs =
    variances.length > 0
      ? Math.max(0, 100 - variances.reduce((sum, v) => sum + v, 0) / variances.length)
      : null;

  return { otcr, sas, svs, doneCount: done.length, activeCount: active.length };
};

/**
 * Schedule Health [0-100] using the composite for the sprint's life-cycle state.
 * N/A with no eligible task, or when any input of the chosen composite is N/A
 * (for example SVS, which needs task start dates and forecast or actual dates).
 */
export const scheduleHealth = (tasks = [], now = new Date()) => {
  const { otcr, sas, svs, doneCount, activeCount } = scheduleComponents(tasks, now);
  if (doneCount + activeCount === 0) return null;

  if (doneCount > 0 && activeCount > 0) {
    return weightedSum(SCHEDULE_HEALTH_WEIGHTS.MIXED, { OTCR: otcr, SAS: sas, SVS: svs });
  }
  if (doneCount === 0) {
    return weightedSum(SCHEDULE_HEALTH_WEIGHTS.ACTIVE_ONLY, { SAS: sas, SVS: svs });
  }
  return weightedSum(SCHEDULE_HEALTH_WEIGHTS.DONE_ONLY, { OTCR: otcr, SVS: svs });
};

// -------------------------------------------------------------- Milestones (3.2)

const isAchieved = (m) =>
  (m.status === "ACHIEVED" || m.status === "DONE") && Boolean(m.actualCompletionDate);

/** Score M_i [0-100] for one milestone (validated inequalities, section 3.2). */
const milestoneScore = (m, now) => {
  const lateDays = (from, to) => Math.max(0, daysBetween(from, to));
  const penalised = (days) => Math.max(0, 100 - days * MILESTONE_LATE_PENALTY_PER_DAY);

  if (isAchieved(m)) return penalised(lateDays(m.targetDate, m.actualCompletionDate));
  if (daysUntil(m.targetDate, now) < 0) return 0; // missed
  if (m.hasOpenBlocker || (m.forecastDate && daysBetween(m.targetDate, m.forecastDate) > 0)) {
    return penalised(m.forecastDate ? lateDays(m.targetDate, m.forecastDate) : 0);
  }
  return 100;
};

/**
 * Milestone Health [0-100]. Phases are NOT milestones: only milestone records
 * (`targetDate`, `forecastDate`, `actualCompletionDate`, `status`) are scored,
 * and there is no milestone table yet, so callers currently pass none (N/A).
 * Cancelled and duplicate milestones are excluded. N/A when there are none, when
 * a target date is missing, or when a milestone is marked achieved without a
 * verified completion date. Weights are 1/N_m unless every milestone has a
 * `criticalityWeight`.
 */
export const milestoneHealth = (milestones = [], now = new Date()) => {
  const included = milestones.filter(
    (m) => !m.isDeleted && !m.isDuplicate && m.status !== "CANCELLED",
  );
  if (included.length === 0) return null;
  if (included.some((m) => !m.targetDate)) return null;
  if (included.some((m) => (m.status === "ACHIEVED" || m.status === "DONE") && !m.actualCompletionDate)) {
    return null;
  }

  const useCriticality = included.every((m) => isNumber(m.criticalityWeight));
  const weights = included.map((m) => (useCriticality ? m.criticalityWeight : 1 / included.length));
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  if (!(totalWeight > 0)) return null;

  const weighted = included.reduce((sum, m, i) => sum + weights[i] * milestoneScore(m, now), 0);
  return weighted / totalWeight;
};

/** Milestone Risk = 100 - Milestone Health. */
export const milestoneRisk = (milestones = [], now = new Date()) => {
  const health = milestoneHealth(milestones, now);
  return isNumber(health) ? 100 - health : null;
};

// ------------------------------------------------------------- Dependency (3.3)

/** Unresolved blockers on active, non-cancelled tasks. */
const unresolvedBlockers = (tasks, blockers) => {
  const eligibleIds = new Set(tasks.filter(isOpenTask).map((t) => t.id));
  return blockers.filter((b) => b.status !== "RESOLVED" && eligibleIds.has(b.blockedTaskId));
};

/** Number of unresolved blockers with no severity (each takes the Medium penalty; log as missing_severity). */
export const blockersMissingSeverity = (tasks = [], blockers = []) =>
  unresolvedBlockers(tasks, blockers).filter((b) => !b.severity).length;

/**
 * Dependency Risk = min(100, 0.60 x BTR + 0.40 x BSP).
 * BTR is the share of active tasks with at least one unresolved blocker; BSP is
 * the capped sum of severity points. `blockers` is `[{ blockedTaskId, severity, status }]`.
 * N/A without a blocker source (`blockers` not an array), or with no active tasks.
 * A task's `isBlocked` flag is not a blocker record and is never used.
 */
export const dependencyRisk = (tasks = [], blockers) => {
  if (!Array.isArray(blockers)) return null;
  const eligible = tasks.filter(isOpenTask);
  if (eligible.length === 0) return null;

  const unresolved = unresolvedBlockers(tasks, blockers);
  const blockedTasks = new Set(unresolved.map((b) => b.blockedTaskId)).size;
  const btr = (blockedTasks / eligible.length) * 100;
  const bsp = Math.min(
    100,
    unresolved.reduce(
      (sum, b) =>
        sum +
        (BLOCKER_SEVERITY_POINTS[String(b.severity).toUpperCase()] ??
          BLOCKER_SEVERITY_POINTS[DEFAULT_BLOCKER_SEVERITY]),
      0,
    ),
  );

  return Math.min(100, weightedSum(DEPENDENCY_WEIGHTS, { BTR: btr, BSP: bsp }));
};

/** Dependency Health = 100 - Dependency Risk. */
export const dependencyHealth = (risk) => (isNumber(risk) ? 100 - risk : null);

// ------------------------------------------------------------ Project Health (3)

/**
 * Project Health Score, Formula A (the only production formula). N/A unless all
 * four components are available (no renormalisation, no 0 or 100 defaults).
 */
export const projectHealthScore = ({ schedule, milestone, dependency, resource }) =>
  weightedSum(HEALTH_WEIGHTS, {
    SCHEDULE: schedule,
    MILESTONE: milestone,
    DEPENDENCY: dependency,
    RESOURCE: resource,
  });

/** Names of the Health components that are N/A, for the "Incomplete" display. */
export const missingHealthComponents = ({ schedule, milestone, dependency, resource }) =>
  Object.entries({ schedule, milestone, dependency, resource })
    .filter(([, value]) => !isNumber(value))
    .map(([name]) => name);

/** Health band on the score rounded to two decimals: 80+ Healthy, 60+ Needs Attention, else Critical. */
export const healthBand = (score) => {
  if (!isNumber(score)) return null;
  const rounded = round2(score);
  if (rounded >= ALERT_THRESHOLDS.HEALTH_WARNING) return "HEALTHY";
  if (rounded >= ALERT_THRESHOLDS.HEALTH_CRITICAL) return "NEEDS_ATTENTION";
  return "CRITICAL";
};

// --------------------------------------------------------------- Data quality (4)

/**
 * Data Quality Risk = missing mandatory field instances / expected x 100.
 * Counts only the mandatory fields the schema holds: project name, owner, status,
 * start date, due date and milestone information, plus the status of each active task.
 * Project priority is not stored, so it is not counted.
 */
export const dataQualityRisk = (project, tasks) => {
  const hasText = (value) => typeof value === "string" && value.trim() !== "";
  const hasMilestones = hasText(project.milestones) || (project.phases || []).length > 0;
  const projectFields = [
    hasText(project.name),
    Boolean(project.createdByUserId),
    hasText(project.status),
    Boolean(project.startDate),
    Boolean(project.endDate),
    hasMilestones,
  ];
  const active = tasks.filter(isOpenTask);

  const expected = projectFields.length + active.length;
  const missing =
    projectFields.filter((present) => !present).length + active.filter((t) => !t.status).length;
  return (missing / expected) * 100;
};

// ------------------------------------------------------------------ Delay (5)

/**
 * Predicted Delay Risk. N/A if any input is unavailable, including a missing
 * confirmed baseline (the "Prediction unavailable" case) and no active tasks.
 *
 * @param {{ project: Object, tasks: Array, now: Date, milestoneRisk: number|null, resourceConstraintRisk: number|null }} input
 */
export const predictedDelayRisk = ({
  project,
  tasks,
  now = new Date(),
  milestoneRisk: milestone,
  resourceConstraintRisk: resource,
}) => {
  const baselineDays = project.baselineDurationDays;
  if (!isNumber(baselineDays) || baselineDays <= 0 || !project.startDate) return null;

  const elapsedDays = Math.max(0, (new Date(now) - new Date(project.startDate)) / DAY_MS);
  const timeline = Math.min(100, (elapsedDays / baselineDays) * 100);

  const active = tasks.filter(isOpenTask);
  if (active.length === 0) return null;
  const critical = active.filter((t) => t.priority === "URGENT").length;
  const openCritical = Math.min(100, (critical / active.length) * 200);

  return weightedSum(DELAY_WEIGHTS, {
    TIMELINE: timeline,
    OPEN_CRITICAL: openCritical,
    MILESTONE: milestone,
    RESOURCE: resource,
  });
};

/**
 * Overall Risk Score. N/A if any component is unavailable. The remaining
 * weights are never redistributed.
 */
export const riskScore = ({
  predictedDelayRisk: delay,
  milestoneRisk: milestone,
  resourceConstraintRisk: resource,
  dependencyRisk: dependency,
  dataQualityRisk: dataQuality,
}) =>
  weightedSum(RISK_SCORE_WEIGHTS, {
    DELAY: delay,
    MILESTONE: milestone,
    RESOURCE: resource,
    DEPENDENCY: dependency,
    DATA_QUALITY: dataQuality,
  });

/** Risk band on the score rounded to two decimals: <= 30, <= 70, <= 89, above. */
export const riskBand = (score) => {
  if (!isNumber(score)) return null;
  const rounded = round2(score);
  if (rounded <= RISK_BANDS.LOW_MAX) return "LOW";
  if (rounded <= RISK_BANDS.MEDIUM_MAX) return "MEDIUM";
  if (rounded <= RISK_BANDS.HIGH_MAX) return "HIGH";
  return "CRITICAL";
};

/** Delay risk category on the score rounded to two decimals: <= 49, <= 69, <= 84, above. */
export const delayBand = (score) => {
  if (!isNumber(score)) return null;
  const rounded = round2(score);
  if (rounded <= DELAY_BANDS.LOW_MAX) return "LOW";
  if (rounded <= DELAY_BANDS.MODERATE_MAX) return "MODERATE";
  if (rounded <= DELAY_BANDS.HIGH_MAX) return "HIGH";
  return "CRITICAL";
};
