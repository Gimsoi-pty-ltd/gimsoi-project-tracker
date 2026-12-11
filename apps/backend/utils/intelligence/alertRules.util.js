/**
 * Pure alert and escalation rules (no database access), so that threshold
 * boundaries and routing order can be tested directly.
 *
 * Alerts are raised from the scores the intelligence services already calculate
 * (health, risk, delay risk) and the Confidence Framework. This file only compares
 * those scores with the approved bands (GM-AI-001 v2.1). A score that is `null` or
 * missing is N/A and raises no alert.
 */
import ROLES from "../../constants/roles.js";
import {
  ALERT_CATEGORY,
  ALERT_ROUTING,
  ALERT_SEVERITY,
  ALERT_THRESHOLDS,
  CONFIDENCE_GATE,
  CONFIDENCE_RATING,
  DELAY_BANDS,
  ESCALATION_ROUTING,
  FORMULA_VERSION,
  HEALTH_CLASSIFICATION,
  RISK_BANDS,
} from "./alert.constants.js";

const isScore = (value) => typeof value === "number" && Number.isFinite(value);

// Bands are checked at two decimals (GM-AI-001 v2.1 section 2).
const round2 = (value) => (isScore(value) ? Math.round(value * 100) / 100 : null);

/** Risk Score bands. Also used for the milestone and resource factors of the risk score. */
export const riskBand = (score) => {
  const value = round2(score);
  if (value === null) return null;
  if (value <= RISK_BANDS.LOW_MAX) return "LOW";
  if (value <= RISK_BANDS.MEDIUM_MAX) return "MEDIUM";
  if (value <= RISK_BANDS.HIGH_MAX) return "HIGH";
  return "CRITICAL";
};

/** Predicted Delay Risk bands. */
export const delayBand = (score) => {
  const value = round2(score);
  if (value === null) return null;
  if (value <= DELAY_BANDS.LOW_MAX) return "LOW";
  if (value <= DELAY_BANDS.MODERATE_MAX) return "MODERATE";
  if (value <= DELAY_BANDS.HIGH_MAX) return "HIGH";
  return "CRITICAL";
};

/** Project Health bands: 0-59.99 Critical, 60-79.99 Needs Attention, 80-100 Healthy. */
export const healthBand = (score) => {
  const value = round2(score);
  if (value === null) return null;
  if (value < ALERT_THRESHOLDS.HEALTH_CRITICAL) return "CRITICAL";
  if (value < ALERT_THRESHOLDS.HEALTH_WARNING) return "NEEDS_ATTENTION";
  return "HEALTHY";
};

// Band names mapped to alert severities. LOW raises no alert.
const BAND_SEVERITY = Object.freeze({
  MEDIUM: ALERT_SEVERITY.MEDIUM,
  MODERATE: ALERT_SEVERITY.MEDIUM,
  HIGH: ALERT_SEVERITY.HIGH,
  CRITICAL: ALERT_SEVERITY.CRITICAL,
});

// Confidence rating mapped to an alert severity. HIGH confidence raises no alert.
const CONFIDENCE_SEVERITY = Object.freeze({
  [CONFIDENCE_RATING.MEDIUM_VERIFY]: ALERT_SEVERITY.MEDIUM,
  [CONFIDENCE_RATING.MEDIUM_RESTRICTED]: ALERT_SEVERITY.HIGH,
  [CONFIDENCE_RATING.LOW_HOLD]: ALERT_SEVERITY.CRITICAL,
});

// Escalation target by severity for risk-score, resource, milestone and confidence alerts.
const routingForRiskSeverity = (severity) => {
  if (severity === ALERT_SEVERITY.CRITICAL) return ALERT_ROUTING.EXECUTIVE;
  if (severity === ALERT_SEVERITY.HIGH) return ALERT_ROUTING.BUSINESS_OWNER;
  return ALERT_ROUTING.PM_REVIEW;
};

// Delay risk: Critical triggers the automated escalation workflow; High stays with the PM.
const routingForDelaySeverity = (severity) =>
  severity === ALERT_SEVERITY.CRITICAL ? ALERT_ROUTING.EXECUTIVE : ALERT_ROUTING.PM_REVIEW;

const label = (band) => band.toLowerCase().replace("_", " ");

/** Project Health score. N/A (no alert) when the health service has no score. */
const healthAlerts = (project, { health }) => {
  const band = healthBand(health?.score);
  if (!band || band === "HEALTHY") return [];

  const isCritical = band === "CRITICAL";
  const threshold = isCritical ? ALERT_THRESHOLDS.HEALTH_CRITICAL : ALERT_THRESHOLDS.HEALTH_WARNING;
  const classification = isCritical
    ? HEALTH_CLASSIFICATION.CRITICAL
    : HEALTH_CLASSIFICATION.NEEDS_ATTENTION;
  const score = round2(health.score);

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
        components: health.components ?? null,
        routing: isCritical ? ALERT_ROUTING.HEALTH_CRITICAL : ALERT_ROUTING.PM_REVIEW,
      },
    },
  ];
};

/** Predicted Delay Risk. N/A (no alert) when the delay-risk service has no score. */
const delayRiskAlerts = (project, { delayRisk }) => {
  const band = delayBand(delayRisk?.score);
  const severity = BAND_SEVERITY[band];
  if (!severity) return [];

  const score = round2(delayRisk.score);
  return [
    {
      key: "schedule:delay-risk",
      category: ALERT_CATEGORY.SCHEDULE,
      severity,
      title: `Delay risk ${label(band)}: Project "${project.name}" (score ${score})`,
      message: `Predicted delay risk is ${score} (${band}).`,
      metadata: {
        formulaVersion: FORMULA_VERSION,
        predictedDelayRisk: score,
        category: band,
        indicators: delayRisk.indicators ?? null,
        routing: routingForDelaySeverity(severity),
      },
    },
  ];
};

/** Overall Risk Score. N/A (no alert) when the risk service has no score. */
const riskScoreAlerts = (project, { risk }) => {
  const band = riskBand(risk?.score);
  const severity = BAND_SEVERITY[band];
  if (!severity) return [];

  const score = round2(risk.score);
  return [
    {
      key: "risk:score",
      category: ALERT_CATEGORY.RISK,
      severity,
      title: `Project risk ${label(band)}: "${project.name}" (score ${score})`,
      message: `Project risk score is ${score} (${band}).`,
      metadata: {
        formulaVersion: FORMULA_VERSION,
        riskScore: score,
        band,
        components: risk.factors ?? null,
        routing: routingForRiskSeverity(severity),
      },
    },
  ];
};

/**
 * A single factor of the risk score (resource constraint risk, milestone risk),
 * on the Risk Score bands (pending approval). N/A when the factor is null.
 */
const factorAlert = (project, risk, { factor, key, category, name }) => {
  const value = risk?.factors?.[factor];
  const band = riskBand(value);
  const severity = BAND_SEVERITY[band];
  if (!severity) return [];

  const score = round2(value);
  return [
    {
      key,
      category,
      severity,
      title: `${name} ${label(band)}: Project "${project.name}" (score ${score})`,
      message: `${name} is ${score} (${band}).`,
      metadata: {
        formulaVersion: FORMULA_VERSION,
        [factor]: score,
        band,
        routing: routingForRiskSeverity(severity),
      },
    },
  ];
};

const resourceAlerts = (project, { risk }) =>
  factorAlert(project, risk, {
    factor: "resourceConstraintRisk",
    key: "resource:project",
    category: ALERT_CATEGORY.RESOURCE,
    name: "Resource constraint risk",
  });

const milestoneAlerts = (project, { risk }) =>
  factorAlert(project, risk, {
    factor: "milestoneRisk",
    key: "milestone:risk",
    category: ALERT_CATEGORY.MILESTONE,
    name: "Milestone risk",
  });

/**
 * Confidence below 80 (section 6). HIGH raises no alert. The Alert category is a
 * database enum without a confidence value, so these are filed under RISK, which
 * clients cannot see. N/A (no alert) when the confidence lookup returned no score.
 */
const confidenceAlerts = (project, { confidence }) => {
  const severity = CONFIDENCE_SEVERITY[confidence?.rating];
  if (!severity || !isScore(confidence?.confidenceScore)) return [];

  const score = round2(confidence.confidenceScore);
  const gate = CONFIDENCE_GATE[confidence.rating];
  return [
    {
      key: "confidence:level",
      category: ALERT_CATEGORY.RISK,
      severity,
      title: `Low data confidence: Project "${project.name}" (score ${score})`,
      message: `Confidence is ${score} (${confidence.rating}).${
        gate.allowAutoEscalate ? "" : " Automated actions are on hold until the data improves."
      }`,
      metadata: {
        formulaVersion: FORMULA_VERSION,
        confidenceScore: score,
        confidenceRating: confidence.rating,
        components: confidence.components ?? null,
        routing: routingForRiskSeverity(severity),
      },
    },
  ];
};

/**
 * Returns the alert conditions that currently apply to a project.
 * Only ACTIVE projects are evaluated. Each result has a `key` that identifies the
 * condition within its project.
 *
 * @param {{ name: string, status: string }} project
 * @param {{ health?: Object|null, risk?: Object|null, delayRisk?: Object|null, confidence?: Object|null }} scores
 *   the outputs of the health, risk, delay-risk and confidence services; a missing
 *   or null entry (or a null score inside it) is N/A and raises nothing.
 */
export const evaluateProjectConditions = (project, scores = {}) => {
  if (project.status !== "ACTIVE") return [];

  return [
    ...healthAlerts(project, scores),
    ...riskScoreAlerts(project, scores),
    ...delayRiskAlerts(project, scores),
    ...resourceAlerts(project, scores),
    ...milestoneAlerts(project, scores),
    ...confidenceAlerts(project, scores),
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
