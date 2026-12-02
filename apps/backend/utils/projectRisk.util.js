/**
 * Pure risk calculations from GM-AI-001 v2.0 (no database access).
 *
 * Every function returns `null` when its result is not available (N/A). Missing
 * data is never turned into 0, and a composite never re-weights the components
 * it does have (sections 2.1 and 6.1).
 */
import {
  DEFAULT_BLOCKER_PENALTY,
  DELAY_BANDS,
  DELAY_WEIGHTS,
  RESOURCE_UTILISATION,
  RISK_BANDS,
  RISK_SCORE_WEIGHTS,
} from "../constants/alert.constants.js";

const DAY_MS = 24 * 60 * 60 * 1000;

const utcDay = (date) => Math.floor(new Date(date).getTime() / DAY_MS);

/** Whole UTC calendar days until the due date. 0 on the due day, negative after it. */
export const daysUntil = (dueDate, now = new Date()) => utcDay(dueDate) - utcDay(now);

const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const isOpenTask = (task) => task.status !== "DONE" && task.status !== "CANCELLED";
const isBlockedTask = (task) => Boolean(task.isBlocked) || task.status === "BLOCKED";

/** U = effort / capacity x 100. N/A without verified capacity and effort, or capacity <= 0 (section 7.1). */
export const resourceUtilisation = (capacity, effort) => {
  if (!isNumber(capacity) || !isNumber(effort) || capacity <= 0 || effort < 0) return null;
  return (effort * 100) / capacity;
};

/** Resource Constraint Risk from the utilisation ratio (section 7.2). */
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
 * Resource Constraint Risk for a project: the highest risk of any person with open
 * tasks. N/A if there are no assigned open tasks, or if any of those people lacks
 * verified capacity or effort (a person is never skipped or assumed to be fine).
 *
 * @param {Array} tasks - project tasks
 * @param {Object} capacityByUser - { [userId]: { capacity, effort } }
 */
export const projectResourceConstraintRisk = (tasks, capacityByUser = {}) => {
  const assigneeIds = new Set(
    tasks
      .filter((t) => isOpenTask(t) && t.assigneeId && t.assignee && !t.assignee.isDeleted)
      .map((t) => t.assigneeId),
  );
  if (assigneeIds.size === 0) return null;

  let highest = 0;
  for (const id of assigneeIds) {
    const entry = capacityByUser[id];
    const risk = resourceConstraintRisk(resourceUtilisation(entry?.capacity, entry?.effort));
    if (risk === null) return null;
    highest = Math.max(highest, risk);
  }
  return highest;
};

/**
 * Milestone Risk = 100 - Milestone Health (section 4.2). A phase counts as a milestone.
 * Past due and unfinished scores 0, otherwise on track scores 100 (no forecast data exists).
 * N/A with no dated phases, and when any phase is COMPLETED: the schema has no verified
 * actual completion date, so an achievement cannot be credited (section 4.1, QA-06).
 */
export const milestoneRisk = (phases = [], now = new Date()) => {
  const eligible = phases.filter((p) => !p.isDeleted && p.endDate);
  if (eligible.length === 0) return null;
  if (eligible.some((p) => p.status === "COMPLETED")) return null;

  const scores = eligible.map((p) => (daysUntil(p.endDate, now) < 0 ? 0 : 100));
  const health = scores.reduce((sum, score) => sum + score, 0) / scores.length;
  return 100 - health;
};

/**
 * Dependency Risk = min(100, 0.60 x BTR + 0.40 x BSP) (section 5.2).
 * An open blocker is a task flagged blocked. Tasks carry no blocker severity, so
 * every blocker takes the default Medium penalty of 8. N/A with no active tasks.
 */
export const dependencyRisk = (tasks) => {
  const active = tasks.filter(isOpenTask);
  if (active.length === 0) return null;

  const blocked = active.filter(isBlockedTask).length;
  const blockedTaskRatio = (blocked / active.length) * 100;
  const severityPenalty = Math.min(100, blocked * DEFAULT_BLOCKER_PENALTY);
  return Math.min(100, 0.6 * blockedTaskRatio + 0.4 * severityPenalty);
};

/** Number of open blockers that took the default severity penalty. */
export const blockersWithDefaultSeverity = (tasks) =>
  tasks.filter((t) => isOpenTask(t) && isBlockedTask(t)).length;

/**
 * Data Quality Risk = missing mandatory field instances / expected x 100 (section 5.3).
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

/**
 * Predicted Delay Risk (section 8.1). N/A if any input is unavailable, including
 * a missing baseline (the "Prediction unavailable" case, QA-08).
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
  if (!project.startDate || !project.endDate) return null;
  const baselineDays = (new Date(project.endDate) - new Date(project.startDate)) / DAY_MS;
  if (!(baselineDays > 0)) return null;

  const elapsedDays = Math.max(0, (new Date(now) - new Date(project.startDate)) / DAY_MS);
  const timeline = Math.min(100, (elapsedDays / baselineDays) * 100);

  const active = tasks.filter(isOpenTask);
  if (active.length === 0) return null;
  const critical = active.filter((t) => t.priority === "URGENT").length;
  const openCritical = Math.min(100, (critical / active.length) * 200);

  if (!isNumber(milestone) || !isNumber(resource)) return null;

  return (
    DELAY_WEIGHTS.TIMELINE * timeline +
    DELAY_WEIGHTS.OPEN_CRITICAL * openCritical +
    DELAY_WEIGHTS.MILESTONE * milestone +
    DELAY_WEIGHTS.RESOURCE * resource
  );
};

/**
 * Risk Score (section 5.3). N/A if any component is unavailable. The remaining
 * weights are never redistributed (section 6.1).
 */
export const riskScore = ({
  predictedDelayRisk: delay,
  milestoneRisk: milestone,
  resourceConstraintRisk: resource,
  dependencyRisk: dependency,
  dataQualityRisk: dataQuality,
}) => {
  const components = [delay, milestone, resource, dependency, dataQuality];
  if (!components.every(isNumber)) return null;

  return (
    RISK_SCORE_WEIGHTS.DELAY * delay +
    RISK_SCORE_WEIGHTS.MILESTONE * milestone +
    RISK_SCORE_WEIGHTS.RESOURCE * resource +
    RISK_SCORE_WEIGHTS.DEPENDENCY * dependency +
    RISK_SCORE_WEIGHTS.DATA_QUALITY * dataQuality
  );
};

/** Risk band using exact boundaries: <= 30, <= 70, <= 89, above (section 5.3). */
export const riskBand = (score) => {
  if (!isNumber(score)) return null;
  if (score <= RISK_BANDS.LOW_MAX) return "LOW";
  if (score <= RISK_BANDS.MEDIUM_MAX) return "MEDIUM";
  if (score <= RISK_BANDS.HIGH_MAX) return "HIGH";
  return "CRITICAL";
};

/** Delay risk category: <= 49, <= 69, <= 84, above (section 8.4). */
export const delayBand = (score) => {
  if (!isNumber(score)) return null;
  if (score <= DELAY_BANDS.LOW_MAX) return "LOW";
  if (score <= DELAY_BANDS.MODERATE_MAX) return "MODERATE";
  if (score <= DELAY_BANDS.HIGH_MAX) return "HIGH";
  return "CRITICAL";
};
