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

/**
 * Thresholds.
 *
 * APPROVED (GM-AI-001 v2.0): the health bands, the risk and delay-risk bands
 * and the resource utilisation bands below.
 * PENDING APPROVAL: SCHEDULE_OVERDUE_DAYS_CRITICAL and the MILESTONE_* values.
 */
export const ALERT_THRESHOLDS = Object.freeze({
  // Health (section 2.2): 0-59 is Critical (CRITICAL), 60-79 is Needs Attention (HIGH).
  HEALTH_CRITICAL: 60,
  HEALTH_WARNING: 80,

  // Project past its end date: days overdue >= this is CRITICAL, otherwise HIGH.
  SCHEDULE_OVERDUE_DAYS_CRITICAL: 7,

  // Milestone: due in <= UPCOMING_DAYS with progress < MIN_PROGRESS is MEDIUM.
  // An incomplete milestone past its due date is HIGH.
  MILESTONE_UPCOMING_DAYS: 3,
  MILESTONE_MIN_PROGRESS_PERCENT: 50,
});

// Risk Score bands (section 5.3): <= 30 Low, <= 70 Medium, <= 89 High, above Critical.
export const RISK_BANDS = Object.freeze({ LOW_MAX: 30, MEDIUM_MAX: 70, HIGH_MAX: 89 });

// Predicted Delay Risk bands (section 8.4): <= 49 Low, <= 69 Moderate, <= 84 High, above Critical.
export const DELAY_BANDS = Object.freeze({ LOW_MAX: 49, MODERATE_MAX: 69, HIGH_MAX: 84 });

// Resource utilisation U = effort / capacity x 100 (section 7.2).
export const RESOURCE_UTILISATION = Object.freeze({
  OPTIMAL_MAX: 85,
  FULL_MAX: 100,
  OVERLOAD_MAX: 120,
});

// Risk Score weights (section 5.3). They must sum to 1.
export const RISK_SCORE_WEIGHTS = Object.freeze({
  DELAY: 0.3,
  MILESTONE: 0.25,
  RESOURCE: 0.2,
  DEPENDENCY: 0.15,
  DATA_QUALITY: 0.1,
});

// Predicted Delay Risk weights (section 8.1). They must sum to 1.
export const DELAY_WEIGHTS = Object.freeze({
  TIMELINE: 0.4,
  OPEN_CRITICAL: 0.3,
  MILESTONE: 0.2,
  RESOURCE: 0.1,
});

// Default penalty for an open blocker without a severity (section 5.2): Medium.
export const DEFAULT_BLOCKER_PENALTY = 8;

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
