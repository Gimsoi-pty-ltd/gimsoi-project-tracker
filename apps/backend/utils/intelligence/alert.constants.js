import ROLES from "../../constants/roles.js";

export const ALERT_CATEGORY = Object.freeze({
  HEALTH: "HEALTH",
  SCHEDULE: "SCHEDULE",
  RISK: "RISK",
  RESOURCE: "RESOURCE",
  MILESTONE: "MILESTONE",
});

export const ALERT_SEVERITY = Object.freeze({
  LOW: "LOW",
  MEDIUM: "MEDIUM",
  HIGH: "HIGH",
  CRITICAL: "CRITICAL",
});

export const ALERT_SEVERITY_RANK = Object.freeze({
  LOW: 1,
  MEDIUM: 2,
  HIGH: 3,
  CRITICAL: 4,
});

export const ALERT_STATUS = Object.freeze({
  OPEN: "OPEN",
  RESOLVED: "RESOLVED",
  DISMISSED: "DISMISSED",
});

export const ESCALATION_STATUS = Object.freeze({
  PENDING: "PENDING",
  ACKNOWLEDGED: "ACKNOWLEDGED",
  RESOLVED: "RESOLVED",
});

// Categories a CLIENT may see. RISK and RESOURCE alerts are internal.
export const CLIENT_VISIBLE_CATEGORIES = Object.freeze([
  ALERT_CATEGORY.HEALTH,
  ALERT_CATEGORY.SCHEDULE,
  ALERT_CATEGORY.MILESTONE,
]);

// Approved health classifications that raise an alert. Scores of 80-100 are Healthy.
export const HEALTH_CLASSIFICATION = Object.freeze({
  NEEDS_ATTENTION: "Needs Attention",
  CRITICAL: "Critical",
});

/** Spec the alert bands follow, recorded in alert metadata. */
export const FORMULA_VERSION = "GM-AI-001 v2.1";

/**
 * Thresholds. The scores themselves come from the intelligence services
 * (health, risk, delay risk) and the confidence service; the alert engine only
 * compares them with the approved bands.
 *
 * PENDING APPROVAL: the use of the Risk Score bands (RISK_BANDS) on the milestone
 * and resource-constraint factors of the risk score.
 */
export const ALERT_THRESHOLDS = Object.freeze({
  // Health (section 3): 0-59.99 is Critical (CRITICAL), 60-79.99 is Needs Attention (HIGH).
  HEALTH_CRITICAL: 60,
  HEALTH_WARNING: 80,
});

// Risk Score bands (section 4): <= 30 Low, <= 70 Medium, <= 89 High, above Critical.
export const RISK_BANDS = Object.freeze({ LOW_MAX: 30, MEDIUM_MAX: 70, HIGH_MAX: 89 });

// Predicted Delay Risk bands (section 5): <= 49 Low, <= 69 Moderate, <= 84 High, above Critical.
export const DELAY_BANDS = Object.freeze({ LOW_MAX: 49, MODERATE_MAX: 69, HIGH_MAX: 84 });

// Confidence ratings from the Confidence Framework service (section 6).
export const CONFIDENCE_RATING = Object.freeze({
  HIGH: "HIGH",
  MEDIUM_VERIFY: "MEDIUM_VERIFY",
  MEDIUM_RESTRICTED: "MEDIUM_RESTRICTED",
  LOW_HOLD: "LOW_HOLD",
});

/**
 * What each rating allows the alert engine to do. Alerts are always created;
 * confidence only gates automation. A rating that is not listed is treated as LOW_HOLD.
 *   HIGH (80+):               full automation.
 *   MEDIUM_VERIFY (75-79.99): alerts carry a PM verification tag.
 *   MEDIUM_RESTRICTED (60-74.99): automated actions (auto-escalation) disabled.
 *   LOW_HOLD (< 60):          automated actions disabled, missing-data notice.
 */
export const CONFIDENCE_GATE = Object.freeze({
  HIGH: Object.freeze({ allowAutoEscalate: true, verifyTag: false, missingDataNotice: false }),
  MEDIUM_VERIFY: Object.freeze({ allowAutoEscalate: true, verifyTag: true, missingDataNotice: false }),
  MEDIUM_RESTRICTED: Object.freeze({
    allowAutoEscalate: false,
    verifyTag: true,
    missingDataNotice: true,
  }),
  LOW_HOLD: Object.freeze({ allowAutoEscalate: false, verifyTag: true, missingDataNotice: true }),
});

/**
 * Escalation targets from the guide, mapped onto the roles the app has.
 * slaHours 0 means immediate. The Team Lead tier (Low) raises no alert.
 */
export const ALERT_ROUTING = Object.freeze({
  PM_REVIEW: Object.freeze({
    role: ROLES.PROJECT_MANAGER,
    guideTarget: "Project Manager",
    slaHours: 12,
  }),
  BUSINESS_OWNER: Object.freeze({
    role: ROLES.ADMIN,
    guideTarget: "Business Owner",
    slaHours: 4,
  }),
  EXECUTIVE: Object.freeze({
    role: ROLES.ADMIN,
    guideTarget: "Executive Sponsor",
    slaHours: 0,
  }),
  HEALTH_CRITICAL: Object.freeze({
    role: ROLES.ADMIN,
    guideTarget: "Business Owner and Sponsor",
    slaHours: 0,
  }),
});

// Escalation routing rules
export const ESCALATION_ROUTING = Object.freeze({
  DEFAULT_ROLE: ROLES.PROJECT_MANAGER,
  CRITICAL_ROLE: ROLES.ADMIN,
  // Alert severities that create an escalation without a manual action.
  AUTO_ESCALATE_SEVERITIES: Object.freeze([ALERT_SEVERITY.CRITICAL]),
  // A High risk-score alert is routed to the Business Owner and also escalates automatically.
  AUTO_ESCALATE_HIGH_CATEGORIES: Object.freeze([ALERT_CATEGORY.RISK]),
});
