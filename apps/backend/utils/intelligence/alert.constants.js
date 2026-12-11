import ROLES from "./roles.js";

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

/** Formula version recorded in alert metadata. */
export const FORMULA_VERSION = "GM-AI-001 v2.1";

/**
 * Thresholds.
 *
 * APPROVED (GM-AI-001 v2.1): the health bands, the risk and delay-risk bands
 * and the resource utilisation bands below.
 * PENDING APPROVAL: SCHEDULE_OVERDUE_DAYS_CRITICAL, and the use of the Risk Score
 * bands (RISK_BANDS) on Milestone Risk for milestone alerts.
 */
export const ALERT_THRESHOLDS = Object.freeze({
  // Health (section 3): 0-59.99 is Critical (CRITICAL), 60-79.99 is Needs Attention (HIGH).
  HEALTH_CRITICAL: 60,
  HEALTH_WARNING: 80,

  // Project past its end date: days overdue >= this is CRITICAL, otherwise HIGH.
  SCHEDULE_OVERDUE_DAYS_CRITICAL: 7,
});

// Risk Score bands (section 4): <= 30 Low, <= 70 Medium, <= 89 High, above Critical.
export const RISK_BANDS = Object.freeze({ LOW_MAX: 30, MEDIUM_MAX: 70, HIGH_MAX: 89 });

// Predicted Delay Risk bands (section 5): <= 49 Low, <= 69 Moderate, <= 84 High, above Critical.
export const DELAY_BANDS = Object.freeze({ LOW_MAX: 49, MODERATE_MAX: 69, HIGH_MAX: 84 });

// Resource utilisation U = effort / capacity x 100 (section 3.4).
export const RESOURCE_UTILISATION = Object.freeze({
  OPTIMAL_MAX: 85,
  FULL_MAX: 100,
  OVERLOAD_MAX: 120,
});

// Every weight set must sum to 1 (within WEIGHT_TOLERANCE) before a weighted sum runs.
export const WEIGHT_TOLERANCE = 1e-9;

// Project Health Score, Formula A (section 3).
export const HEALTH_WEIGHTS = Object.freeze({
  SCHEDULE: 0.35,
  MILESTONE: 0.3,
  DEPENDENCY: 0.2,
  RESOURCE: 0.15,
});

// Schedule Health composites by sprint life-cycle state (section 3.1).
export const SCHEDULE_HEALTH_WEIGHTS = Object.freeze({
  // Completed and active tasks both exist.
  MIXED: Object.freeze({ OTCR: 0.5, SAS: 0.35, SVS: 0.15 }),
  // No completed tasks yet.
  ACTIVE_ONLY: Object.freeze({ SAS: 0.7, SVS: 0.3 }),
  // Every eligible task is done.
  DONE_ONLY: Object.freeze({ OTCR: 0.75, SVS: 0.25 }),
});

// Dependency Risk = 0.60 x BTR + 0.40 x BSP (section 3.3).
export const DEPENDENCY_WEIGHTS = Object.freeze({ BTR: 0.6, BSP: 0.4 });

// Blocker Severity Penalty points per unresolved blocker (section 3.3).
export const BLOCKER_SEVERITY_POINTS = Object.freeze({
  CRITICAL: 25,
  URGENT: 25,
  HIGH: 15,
  MEDIUM: 8,
  LOW: 3,
});

// A blocker without a severity takes the Medium penalty and is logged as missing_severity.
export const DEFAULT_BLOCKER_SEVERITY = "MEDIUM";

// A late or forecast-late milestone loses this many points per day (section 3.2).
export const MILESTONE_LATE_PENALTY_PER_DAY = 5;

// Risk Score weights (section 4). They must sum to 1.
export const RISK_SCORE_WEIGHTS = Object.freeze({
  DELAY: 0.3,
  MILESTONE: 0.25,
  RESOURCE: 0.2,
  DEPENDENCY: 0.15,
  DATA_QUALITY: 0.1,
});

// Predicted Delay Risk weights (section 5). They must sum to 1.
export const DELAY_WEIGHTS = Object.freeze({
  TIMELINE: 0.4,
  OPEN_CRITICAL: 0.3,
  MILESTONE: 0.2,
  RESOURCE: 0.1,
});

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
