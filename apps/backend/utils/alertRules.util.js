/**
 * Pure alert and escalation rules (no database access), so that threshold
 * boundaries and routing order can be tested directly. Scores follow GM-AI-001 v2.1.
 */
import ROLES from "../constants/roles.js";
import {
  ALERT_CATEGORY,
  ALERT_ROUTING,
  ALERT_SEVERITY,
  ALERT_THRESHOLDS,
  CONFIDENCE_GATE,
  CONFIDENCE_RATING,
  ESCALATION_ROUTING,
  FORMULA_VERSION,
  HEALTH_CLASSIFICATION,
} from "../constants/alert.constants.js";
import {
  blockersMissingSeverity,
  dataQualityRisk,
  daysUntil,
  delayBand,
  dependencyHealth,
  dependencyRisk,
  healthBand,
  milestoneHealth,
  predictedDelayRisk,
  projectHealthScore,
  projectResourceConstraintRisk,
  resourceHealth,
  resourceUtilisation,
  riskBand,
  riskScore,
  scheduleHealth,
} from "./projectRisk.util.js";

export { daysUntil };

// Something is overdue only once its due day has ended.
const isPastDue = (dueDate, now) => Boolean(dueDate) && daysUntil(dueDate, now) < 0;

const toDateString = (date) => new Date(date).toISOString().split("T")[0];
const percentOf = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const countDone = (tasks) => tasks.filter((t) => t.status === "DONE").length;
const round2 = (value) => (typeof value === "number" ? Math.round(value * 100) / 100 : null);

// Band names from the guide mapped to alert severities. LOW raises no alert.
const BAND_SEVERITY = Object.freeze({
  MEDIUM: ALERT_SEVERITY.MEDIUM,
  MODERATE: ALERT_SEVERITY.MEDIUM,
  HIGH: ALERT_SEVERITY.HIGH,
  CRITICAL: ALERT_SEVERITY.CRITICAL,
});

// Escalation target by severity for risk-score and resource alerts.
const routingForRiskSeverity = (severity) => {
  if (severity === ALERT_SEVERITY.CRITICAL) return ALERT_ROUTING.EXECUTIVE;
  if (severity === ALERT_SEVERITY.HIGH) return ALERT_ROUTING.BUSINESS_OWNER;
  return ALERT_ROUTING.PM_REVIEW;
};

// Delay risk: Critical triggers the automated escalation workflow; High stays with the PM.
const routingForDelaySeverity = (severity) =>
  severity === ALERT_SEVERITY.CRITICAL ? ALERT_ROUTING.EXECUTIVE : ALERT_ROUTING.PM_REVIEW;

/**
 * Every score a project's alerts depend on, each `null` (N/A) when an input is missing.
 *
 * @param {Object} project
 * @param {Array} tasks - active, non-deleted, non-cancelled tasks
 * @param {Date} now
 * @param {{ milestones?: Array, blockers?: Array }} inputs - milestone and blocker
 *   records. The database has neither table yet, so callers pass nothing and the
 *   Milestone, Dependency and Health scores stay N/A. Phases are not milestones and
 *   the `isBlocked` flag is not a blocker record, so neither stands in.
 */
const computeScores = (project, tasks, now, { milestones, blockers } = {}) => {
  const schedule = scheduleHealth(tasks, now);
  const milestone = milestoneHealth(milestones ?? [], now);
  const milestoneRiskScore = typeof milestone === "number" ? 100 - milestone : null;
  const dependencyRiskScore = dependencyRisk(tasks, blockers);
  const resourceRisk = projectResourceConstraintRisk(project);

  const health = projectHealthScore({
    schedule,
    milestone,
    dependency: dependencyHealth(dependencyRiskScore),
    resource: resourceHealth(resourceRisk),
  });
  const delay = predictedDelayRisk({
    project,
    tasks,
    now,
    milestoneRisk: milestoneRiskScore,
    resourceConstraintRisk: resourceRisk,
  });
  const dataQuality = dataQualityRisk(project, tasks);
  const risk = riskScore({
    predictedDelayRisk: delay,
    milestoneRisk: milestoneRiskScore,
    resourceConstraintRisk: resourceRisk,
    dependencyRisk: dependencyRiskScore,
    dataQualityRisk: dataQuality,
  });

  return {
    schedule,
    milestone,
    milestoneRisk: milestoneRiskScore,
    dependencyRisk: dependencyRiskScore,
    resourceRisk,
    health,
    delay,
    dataQuality,
    risk,
  };
};

/** Project Health, Formula A. N/A (no alert) unless all four components exist. */
const healthAlerts = (project, scores) => {
  const band = healthBand(scores.health);
  if (!band || band === "HEALTHY") return [];

  const isCritical = band === "CRITICAL";
  const threshold = isCritical
    ? ALERT_THRESHOLDS.HEALTH_CRITICAL
    : ALERT_THRESHOLDS.HEALTH_WARNING;
  const classification = isCritical
    ? HEALTH_CLASSIFICATION.CRITICAL
    : HEALTH_CLASSIFICATION.NEEDS_ATTENTION;
  const score = round2(scores.health);

  return [
    {
      key: "health",
      category: ALERT_CATEGORY.HEALTH,
      severity: isCritical ? ALERT_SEVERITY.CRITICAL : ALERT_SEVERITY.HIGH,
      title: `${isCritical ? "Critical health" : "Health needs attention"}: Project "${project.name}" (score ${score})`,
      message: `Project health score is ${score}, below the threshold of ${threshold}. Classification: ${classification}.`,
      metadata: {
        formulaVersion: FORMULA_VERSION,
        score,
        classification,
        components: {
          schedule: round2(scores.schedule),
          milestone: round2(scores.milestone),
          dependency: round2(dependencyHealth(scores.dependencyRisk)),
          resource: round2(resourceHealth(scores.resourceRisk)),
        },
        routing: isCritical ? ALERT_ROUTING.HEALTH_CRITICAL : ALERT_ROUTING.PM_REVIEW,
      },
    },
  ];
};

const scheduleAlerts = (project, tasks, now) => {
  const alerts = [];
  const closedTasks = countDone(tasks);
  const isIncomplete = tasks.length === 0 || closedTasks < tasks.length;

  if (isIncomplete && isPastDue(project.endDate, now)) {
    const daysOverdue = -daysUntil(project.endDate, now);
    const percentComplete = percentOf(closedTasks, tasks.length);
    alerts.push({
      key: "schedule:overdue",
      category: ALERT_CATEGORY.SCHEDULE,
      severity:
        daysOverdue >= ALERT_THRESHOLDS.SCHEDULE_OVERDUE_DAYS_CRITICAL
          ? ALERT_SEVERITY.CRITICAL
          : ALERT_SEVERITY.HIGH,
      title: `Schedule overdue: Project "${project.name}" is ${daysOverdue} day(s) past target`,
      message: `Project end date was ${toDateString(project.endDate)}. Completion is at ${percentComplete}%.`,
      metadata: { daysOverdue, percentComplete, endDate: project.endDate },
    });
  }

  return alerts;
};

/**
 * Resource Constraint Risk from the project's verified available capacity (C) and
 * assigned effort (E). N/A, with no alert, if either is missing or C <= 0. Task
 * counts are never a capacity proxy.
 */
const resourceAlerts = (project, scores) => {
  const severity = BAND_SEVERITY[riskBand(scores.resourceRisk)];
  if (!severity) return [];

  const utilisation = resourceUtilisation(project.availableCapacity, project.assignedEffort);
  return [
    {
      key: "resource:project",
      category: ALERT_CATEGORY.RESOURCE,
      severity,
      title: `Resource constraint: Project "${project.name}" at ${round2(utilisation)}% utilisation`,
      message: `Assigned effort ${project.assignedEffort} against available capacity ${project.availableCapacity} is ${round2(utilisation)}% utilisation. Resource constraint risk is ${round2(scores.resourceRisk)}.`,
      metadata: {
        formulaVersion: FORMULA_VERSION,
        availableCapacity: project.availableCapacity,
        assignedEffort: project.assignedEffort,
        utilisation: round2(utilisation),
        resourceConstraintRisk: round2(scores.resourceRisk),
        routing: routingForRiskSeverity(severity),
      },
    },
  ];
};

/**
 * Milestone Risk = 100 - Milestone Health. N/A (no alert) without milestone
 * records. The band reuses the Risk Score bands (pending approval).
 */
const milestoneAlerts = (project, scores) => {
  const band = riskBand(scores.milestoneRisk);
  const severity = BAND_SEVERITY[band];
  if (!severity) return [];

  return [
    {
      key: "milestone:risk",
      category: ALERT_CATEGORY.MILESTONE,
      severity,
      title: `Milestone risk ${band.toLowerCase()}: Project "${project.name}" (score ${round2(scores.milestoneRisk)})`,
      message: `Milestone risk is ${round2(scores.milestoneRisk)} (${band}).`,
      metadata: {
        formulaVersion: FORMULA_VERSION,
        milestoneRisk: round2(scores.milestoneRisk),
        milestoneHealth: round2(scores.milestone),
        band,
      },
    },
  ];
};

/**
 * Risk Score and Predicted Delay Risk. Each is N/A, with no alert, unless every
 * component is available.
 */
const riskScoreAlerts = (project, tasks, scores, blockers) => {
  const alerts = [];

  const delaySeverity = BAND_SEVERITY[delayBand(scores.delay)];
  if (delaySeverity) {
    alerts.push({
      key: "schedule:delay-risk",
      category: ALERT_CATEGORY.SCHEDULE,
      severity: delaySeverity,
      title: `Delay risk ${delayBand(scores.delay).toLowerCase()}: Project "${project.name}" (score ${round2(scores.delay)})`,
      message: `Predicted delay risk is ${round2(scores.delay)} (${delayBand(scores.delay)}).`,
      metadata: {
        formulaVersion: FORMULA_VERSION,
        predictedDelayRisk: round2(scores.delay),
        category: delayBand(scores.delay),
        routing: routingForDelaySeverity(delaySeverity),
      },
    });
  }

  const riskSeverity = BAND_SEVERITY[riskBand(scores.risk)];
  if (riskSeverity) {
    alerts.push({
      key: "risk:score",
      category: ALERT_CATEGORY.RISK,
      severity: riskSeverity,
      title: `Project risk ${riskBand(scores.risk).toLowerCase()}: "${project.name}" (score ${round2(scores.risk)})`,
      message: `Project risk score is ${round2(scores.risk)} (${riskBand(scores.risk)}).`,
      metadata: {
        formulaVersion: FORMULA_VERSION,
        riskScore: round2(scores.risk),
        band: riskBand(scores.risk),
        components: {
          predictedDelayRisk: round2(scores.delay),
          milestoneRisk: round2(scores.milestoneRisk),
          resourceConstraintRisk: round2(scores.resourceRisk),
          dependencyRisk: round2(scores.dependencyRisk),
          dataQualityRisk: round2(scores.dataQuality),
        },
        blockersMissingSeverity: blockersMissingSeverity(tasks, blockers),
        routing: routingForRiskSeverity(riskSeverity),
      },
    });
  }

  return alerts;
};

/**
 * Returns the alert conditions that currently apply to a project.
 * Only ACTIVE projects are evaluated. Cancelled and deleted tasks are ignored.
 *
 * Each result has a `key` that identifies the condition within its project.
 *
 * @param {Object} project
 * @param {Date} [now]
 * @param {{ milestones?: Array, blockers?: Array }} [inputs] - milestone and blocker
 *   records. The database has neither yet, so callers pass nothing and Milestone,
 *   Dependency, Health, Delay Risk and Risk Score stay N/A (GM-AI-001 sections 2 and 7).
 */
export const evaluateProjectConditions = (project, now = new Date(), inputs = {}) => {
  if (project.status !== "ACTIVE") return [];

  const tasks = project.tasks.filter((t) => !t.isDeleted && t.status !== "CANCELLED");
  const scores = computeScores(project, tasks, now, inputs);

  return [
    ...healthAlerts(project, scores),
    ...scheduleAlerts(project, tasks, now),
    ...riskScoreAlerts(project, tasks, scores, inputs.blockers),
    ...resourceAlerts(project, scores),
    ...milestoneAlerts(project, scores),
  ];
};

/**
 * What a confidence rating allows (section 6). A missing or unknown rating is
 * treated as LOW_HOLD, so a failed confidence lookup never enables automation.
 */
export const applyConfidenceGate = (rating) =>
  CONFIDENCE_GATE[rating] ?? CONFIDENCE_GATE[CONFIDENCE_RATING.LOW_HOLD];

/** Confidence block stored in an alert's metadata. */
export const confidenceMetadata = (confidence) => {
  const rating = CONFIDENCE_GATE[confidence?.rating] ? confidence.rating : CONFIDENCE_RATING.LOW_HOLD;
  const gate = applyConfidenceGate(rating);
  return {
    score: typeof confidence?.score === "number" ? confidence.score : null,
    rating,
    pmVerificationRequired: gate.verifyTag,
    missingDataNotice: gate.missingDataNotice,
    autoEscalationAllowed: gate.allowAutoEscalate,
  };
};

export const targetRoleForSeverity = (severity) =>
  severity === ALERT_SEVERITY.CRITICAL
    ? ESCALATION_ROUTING.CRITICAL_ROLE
    : ESCALATION_ROUTING.DEFAULT_ROLE;

/** Reads the stored `routing` ({ role, guideTarget, slaHours }) from an alert's metadata, if any. */
export const routingForAlert = (alert) => {
  try {
    const metadata =
      typeof alert?.metadata === "string" ? JSON.parse(alert.metadata) : alert?.metadata;
    return metadata?.routing ?? null;
  } catch {
    return null;
  }
};

/** The role an alert must be escalated to: its guide routing, otherwise by severity. */
export const targetRoleForAlert = (alert) =>
  routingForAlert(alert)?.role ?? targetRoleForSeverity(alert?.severity);

/** True when the alert escalates without a manual action. */
export const shouldAutoEscalate = (alert) =>
  ESCALATION_ROUTING.AUTO_ESCALATE_SEVERITIES.includes(alert.severity) ||
  (alert.severity === ALERT_SEVERITY.HIGH &&
    ESCALATION_ROUTING.AUTO_ESCALATE_HIGH_CATEGORIES.includes(alert.category));

/** Text recorded on an escalation: the guide's target and SLA. */
export const routingNote = (alert) => {
  const routing = routingForAlert(alert);
  if (!routing) return null;
  const sla = routing.slaHours === 0 ? "immediate" : `${routing.slaHours}h`;
  return `Guide target: ${routing.guideTarget}. SLA: ${sla}.`;
};

/**
 * Picks the escalation owner.
 *   PM route:    project creator, then a PM project member, then any PM, then an ADMIN.
 *   ADMIN route: an ADMIN.
 * Falling back to an ADMIN changes the target role, so that the owner's role
 * always matches it. With nobody eligible the escalation is left unassigned.
 */
export const resolveAssignee = ({ targetRole, creator, memberPm, anyPm, anyAdmin }) => {
  const isEligible = (user, role) => Boolean(user) && !user.isDeleted && user.role === role;

  if (targetRole === ROLES.PROJECT_MANAGER) {
    const pm = [creator, memberPm, anyPm].find((u) => isEligible(u, ROLES.PROJECT_MANAGER));
    if (pm) return { targetRole, assignee: pm };
  }

  if (isEligible(anyAdmin, ROLES.ADMIN)) {
    return { targetRole: ROLES.ADMIN, assignee: anyAdmin };
  }

  return { targetRole, assignee: null };
};
