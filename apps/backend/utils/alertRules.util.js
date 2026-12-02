/**
 * Pure alert and escalation rules (no database access), so that threshold
 * boundaries and routing order can be tested directly.
 */
import ROLES from "../constants/roles.js";
import {
  ALERT_CATEGORY,
  ALERT_ROUTING,
  ALERT_SEVERITY,
  ALERT_THRESHOLDS,
  ESCALATION_ROUTING,
  HEALTH_CLASSIFICATION,
} from "../constants/alert.constants.js";
import { calculateProjectHealth } from "./projectHealth.util.js";
import {
  blockersWithDefaultSeverity,
  dataQualityRisk,
  delayBand,
  dependencyRisk,
  daysUntil,
  milestoneRisk,
  predictedDelayRisk,
  projectResourceConstraintRisk,
  resourceConstraintRisk,
  resourceUtilisation,
  riskBand,
  riskScore,
} from "./projectRisk.util.js";

export { daysUntil };

// Something is overdue only once its due day has ended.
const isPastDue = (dueDate, now) => Boolean(dueDate) && daysUntil(dueDate, now) < 0;

const toDateString = (date) => new Date(date).toISOString().split("T")[0];
const percentOf = (part, whole) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const countDone = (tasks) => tasks.filter((t) => t.status === "DONE").length;
const isOpen = (task) => task.status !== "DONE" && task.status !== "CANCELLED";
const round2 = (value) => Math.round(value * 100) / 100;

// Band names from the guide mapped to alert severities. LOW raises no alert.
const BAND_SEVERITY = Object.freeze({
  MEDIUM: ALERT_SEVERITY.MEDIUM,
  MODERATE: ALERT_SEVERITY.MEDIUM,
  HIGH: ALERT_SEVERITY.HIGH,
  CRITICAL: ALERT_SEVERITY.CRITICAL,
});

// Escalation target by severity for risk-score, resource and delay-risk alerts.
const routingForRiskSeverity = (severity) => {
  if (severity === ALERT_SEVERITY.CRITICAL) return ALERT_ROUTING.EXECUTIVE;
  if (severity === ALERT_SEVERITY.HIGH) return ALERT_ROUTING.BUSINESS_OWNER;
  return ALERT_ROUTING.PM_REVIEW;
};

// Delay risk: Critical triggers the automated escalation workflow; High stays with the PM.
const routingForDelaySeverity = (severity) =>
  severity === ALERT_SEVERITY.CRITICAL ? ALERT_ROUTING.EXECUTIVE : ALERT_ROUTING.PM_REVIEW;

const healthAlerts = (project, tasks, now) => {
  if (tasks.length === 0) return [];

  const closedTasks = countDone(tasks);
  const health = calculateProjectHealth({
    percentComplete: percentOf(closedTasks, tasks.length),
    // The shared utility applies its overdue penalty to any past date, so pass
    // one only once the project's due day has ended.
    plannedEndDate: isPastDue(project.endDate, now) ? new Date(0) : null,
    openTasks: tasks.length - closedTasks,
    closedTasks,
  });

  if (health.score >= ALERT_THRESHOLDS.HEALTH_WARNING) return [];

  const isCritical = health.score < ALERT_THRESHOLDS.HEALTH_CRITICAL;
  const threshold = isCritical
    ? ALERT_THRESHOLDS.HEALTH_CRITICAL
    : ALERT_THRESHOLDS.HEALTH_WARNING;
  // Classified here: the shared utility's `status` uses different bands.
  const classification = isCritical
    ? HEALTH_CLASSIFICATION.CRITICAL
    : HEALTH_CLASSIFICATION.NEEDS_ATTENTION;

  return [
    {
      key: "health",
      category: ALERT_CATEGORY.HEALTH,
      severity: isCritical ? ALERT_SEVERITY.CRITICAL : ALERT_SEVERITY.HIGH,
      title: `${isCritical ? "Critical health" : "Health needs attention"}: Project "${project.name}" (score ${health.score})`,
      message: `Project health score is ${health.score}, below the threshold of ${threshold}. Classification: ${classification}.`,
      metadata: {
        score: health.score,
        classification,
        taskCompletionRate: health.taskCompletionRate,
        isOverdue: health.isOverdue,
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
 * Resource Constraint Risk per person from verified capacity and effort (section 7).
 * A person without both values is N/A: no alert, and task count is never a proxy.
 */
const resourceAlerts = (project, tasks, capacityByUser) => {
  const assignees = new Map();
  for (const task of tasks) {
    if (!isOpen(task) || !task.assignee || task.assignee.isDeleted) continue;
    assignees.set(task.assigneeId, task.assignee);
  }

  const alerts = [];
  for (const [assigneeId, assignee] of assignees) {
    const { capacity, effort } = capacityByUser[assigneeId] || {};
    const utilisation = resourceUtilisation(capacity, effort);
    const risk = resourceConstraintRisk(utilisation);
    const severity = BAND_SEVERITY[riskBand(risk)];
    if (!severity) continue;

    alerts.push({
      key: `resource:${assigneeId}`,
      category: ALERT_CATEGORY.RESOURCE,
      severity,
      subjectUserId: assigneeId,
      title: `Resource constraint: ${assignee.fullName} overloaded in "${project.name}"`,
      message: `${assignee.fullName} is at ${round2(utilisation)}% utilisation (${effort} of ${capacity}). Resource constraint risk is ${round2(risk)}.`,
      metadata: {
        assigneeId,
        assigneeName: assignee.fullName,
        utilisation: round2(utilisation),
        resourceConstraintRisk: round2(risk),
        routing: routingForRiskSeverity(severity),
      },
    });
  }
  return alerts;
};

/**
 * Risk Score (section 5.3) and Predicted Delay Risk (section 8). Each is N/A, with
 * no alert, unless every component is available. Today that needs capacity data.
 */
const riskScoreAlerts = (project, tasks, now, capacityByUser) => {
  const milestone = milestoneRisk(project.phases, now);
  const resource = projectResourceConstraintRisk(tasks, capacityByUser);
  const delay = predictedDelayRisk({
    project,
    tasks,
    now,
    milestoneRisk: milestone,
    resourceConstraintRisk: resource,
  });
  const dependency = dependencyRisk(tasks);
  const dataQuality = dataQualityRisk(project, tasks);
  const score = riskScore({
    predictedDelayRisk: delay,
    milestoneRisk: milestone,
    resourceConstraintRisk: resource,
    dependencyRisk: dependency,
    dataQualityRisk: dataQuality,
  });

  const alerts = [];

  const delaySeverity = BAND_SEVERITY[delayBand(delay)];
  if (delaySeverity) {
    alerts.push({
      key: "schedule:delay-risk",
      category: ALERT_CATEGORY.SCHEDULE,
      severity: delaySeverity,
      title: `Delay risk ${delayBand(delay).toLowerCase()}: Project "${project.name}" (score ${round2(delay)})`,
      message: `Predicted delay risk is ${round2(delay)} (${delayBand(delay)}).`,
      metadata: {
        predictedDelayRisk: round2(delay),
        category: delayBand(delay),
        routing: routingForDelaySeverity(delaySeverity),
      },
    });
  }

  const riskSeverity = BAND_SEVERITY[riskBand(score)];
  if (riskSeverity) {
    alerts.push({
      key: "risk:score",
      category: ALERT_CATEGORY.RISK,
      severity: riskSeverity,
      title: `Project risk ${riskBand(score).toLowerCase()}: "${project.name}" (score ${round2(score)})`,
      message: `Project risk score is ${round2(score)} (${riskBand(score)}).`,
      metadata: {
        riskScore: round2(score),
        band: riskBand(score),
        components: {
          predictedDelayRisk: round2(delay),
          milestoneRisk: round2(milestone),
          resourceConstraintRisk: round2(resource),
          dependencyRisk: round2(dependency),
          dataQualityRisk: round2(dataQuality),
        },
        blockersWithDefaultSeverity: blockersWithDefaultSeverity(tasks),
        routing: routingForRiskSeverity(riskSeverity),
      },
    });
  }

  return alerts;
};

const milestoneAlerts = (project, tasks, now) => {
  const alerts = [];

  for (const phase of project.phases) {
    if (phase.isDeleted || phase.status === "COMPLETED" || !phase.endDate) continue;

    const days = daysUntil(phase.endDate, now);
    const phaseTasks = tasks.filter((t) => t.phaseId === phase.id);
    const progress =
      phaseTasks.length > 0 ? (countDone(phaseTasks) / phaseTasks.length) * 100 : 0;
    const base = {
      key: `milestone:${phase.id}`,
      category: ALERT_CATEGORY.MILESTONE,
      metadata: {
        phaseId: phase.id,
        phaseName: phase.name,
        endDate: phase.endDate,
        daysToMilestone: days,
        phaseProgress: Math.round(progress),
      },
    };

    if (days < 0) {
      alerts.push({
        ...base,
        severity: ALERT_SEVERITY.HIGH,
        title: `Milestone overdue: "${phase.name}" in "${project.name}"`,
        message: `Milestone "${phase.name}" was due on ${toDateString(phase.endDate)} and is still ${phase.status}.`,
      });
    } else if (
      days <= ALERT_THRESHOLDS.MILESTONE_UPCOMING_DAYS &&
      progress < ALERT_THRESHOLDS.MILESTONE_MIN_PROGRESS_PERCENT
    ) {
      alerts.push({
        ...base,
        severity: ALERT_SEVERITY.MEDIUM,
        title: `Milestone at risk: "${phase.name}" in "${project.name}"`,
        message: `Milestone "${phase.name}" is due in ${days} day(s) with ${Math.round(progress)}% completion.`,
      });
    }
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
 * @param {{ capacityByUser?: Object }} [inputs] - `capacityByUser` is
 *   `{ [userId]: { capacity, effort } }` in matching units. The database holds no
 *   capacity or effort yet, so callers pass nothing and resource, risk-score and
 *   delay-risk alerts stay N/A (GM-AI-001 sections 6 and 7).
 */
export const evaluateProjectConditions = (project, now = new Date(), inputs = {}) => {
  if (project.status !== "ACTIVE") return [];

  const capacityByUser = inputs.capacityByUser || {};
  const tasks = project.tasks.filter((t) => !t.isDeleted && t.status !== "CANCELLED");

  return [
    ...healthAlerts(project, tasks, now),
    ...scheduleAlerts(project, tasks, now),
    ...riskScoreAlerts(project, tasks, now, capacityByUser),
    ...resourceAlerts(project, tasks, capacityByUser),
    ...milestoneAlerts(project, tasks, now),
  ];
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
