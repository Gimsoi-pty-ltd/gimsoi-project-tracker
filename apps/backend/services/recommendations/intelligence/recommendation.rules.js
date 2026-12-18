import {
  getHealthStatus,
  getRiskLevel,
  getDelayRiskCategory,
} from "../../../utils/intelligence/classifications.js";

const PRIORITY_ORDER = {
  CRITICAL: 1,
  HIGH: 2,
  MEDIUM: 3,
};

const HEALTH_COMPONENTS = {
  scheduleHealth: "Schedule Health",
  milestoneHealth: "Milestone Health",
  dependencyHealth: "Dependency Health",
  resourceHealth: "Resource Health",
};

const RISK_COMPONENTS = {
  delayRisk: "Delay Risk",
  milestoneRisk: "Milestone Risk",
  dependencyRisk: "Dependency Risk",
  resourceRisk: "Resource Risk",
  dataQualityRisk: "Data Quality Risk",
};

const isValidScore = (value) =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 100;

/**
 * Determines whether project intelligence is reliable
 * enough to generate recommendations.
 */
export function evaluateRecommendationGovernance(
  confidenceScore,
  unavailableInputs = []
) {
  if (!isValidScore(confidenceScore)) {
    return {
      confidenceBand: "UNAVAILABLE",
      held: true,
    };
  }

  let confidenceBand;

  if (confidenceScore >= 80) {
    confidenceBand = "FULL";
  } else if (confidenceScore >= 75) {
    confidenceBand = "VERIFY";
  } else if (confidenceScore >= 60) {
    confidenceBand = "RESTRICTED";
  } else {
    confidenceBand = "HOLD";
  }

  return {
    confidenceBand,
    held:
      confidenceBand === "HOLD" ||
      (Array.isArray(unavailableInputs) &&
        unavailableInputs.length > 0),
  };
}

/**
 * Finds the weakest or strongest available component.
 */
function findComponent(components, direction = "lowest") {
  const entries = Object.entries(components ?? {})
    .filter(([, value]) => isValidScore(value));

  if (!entries.length) return null;

  entries.sort((a, b) =>
    direction === "highest"
      ? b[1] - a[1]
      : a[1] - b[1]
  );

  return {
    name: entries[0][0],
    score: entries[0][1],
  };
}

/**
 * Cleans and removes duplicate issue descriptions.
 */
function uniqueFields(values) {
  if (!Array.isArray(values)) return [];

  return [
    ...new Set(
      values
        .filter((value) => typeof value === "string")
        .map((value) => value.trim())
        .filter(Boolean)
    ),
  ];
}

/**
 * Generates actionable recommendations from existing
 * project intelligence calculations.
 */
export function buildProjectRecommendations({
  projectId,
  health,
  risk,
  delayRisk,
  dataQuality,
  confidenceScore,
  confidenceBand,
}) {
  const recommendations = [];

  const add = (rule) => {
    recommendations.push({
      recommendationKey: `${projectId}:${rule.ruleId}`,
      ...rule,
      requiresHumanReview: true,
      automatedActionAllowed: false,
      governance: {
        confidenceBand,
        confidenceScore,
        pmVerificationRequired: confidenceBand !== "FULL",
        automatedActionAllowed: false,
      },
    });
  };

  // -----------------------------------------------
  // 1. PROJECT HEALTH RULES
  // -----------------------------------------------

  const healthStatus = getHealthStatus(health.score);
  const weakestHealth = findComponent(health.components);

  const healthLabel =
    HEALTH_COMPONENTS[weakestHealth?.name] ??
    "project health";

  if (
    healthStatus === "CRITICAL" ||
    healthStatus === "NEEDS_ATTENTION"
  ) {
    const critical = healthStatus === "CRITICAL";

    add({
      ruleId: critical
        ? "HEALTH_CRITICAL"
        : "HEALTH_NEEDS_ATTENTION",

      category: "PROJECT_HEALTH",

      priority: critical ? "CRITICAL" : "HIGH",

      title: critical
        ? "Stabilize critical project health"
        : "Improve project health",

      description:
        `Project health is ${health.score}/100 (${healthStatus}).`,

      recommendedAction:
        `Review ${healthLabel}. Identify underlying problems, assign ` +
        "accountable owners and establish corrective actions.",

      sourceMetric: "health",

      evidence: {
        score: health.score,
        classification: healthStatus,
        weakestComponent: weakestHealth,
        components: health.components,
      },
    });
  }

  // -----------------------------------------------
  // 2. PROJECT RISK RULES
  // -----------------------------------------------

  const riskLevel = getRiskLevel(risk.score);
  const highestRisk = findComponent(
    risk.components,
    "highest"
  );

  const riskLabel =
    RISK_COMPONENTS[highestRisk?.name] ??
    "project risk";

  const riskRules = {
    CRITICAL: {
      priority: "CRITICAL",
      title: "Mitigate critical project risks",
      action:
        `Prioritise ${riskLabel}. Agree mitigation measures and ` +
        "escalate unresolved threats to project decision-makers.",
    },

    HIGH: {
      priority: "HIGH",
      title: "Address high project risk",
      action:
        `Investigate ${riskLabel}. Assign an owner and establish ` +
        "a mitigation plan with a review date.",
    },

    MEDIUM: {
      priority: "MEDIUM",
      title: "Review emerging project risks",
      action:
        `Review ${riskLabel} and monitor its underlying ` +
        "risk components during the next project review.",
    },
  };

  const riskRule = riskRules[riskLevel];

  if (riskRule) {
    add({
      ruleId: `RISK_${riskLevel}`,
      category: "PROJECT_RISK",
      priority: riskRule.priority,
      title: riskRule.title,

      description:
        `Project risk is ${risk.score}/100 (${riskLevel}).`,

      recommendedAction: riskRule.action,
      sourceMetric: "risk",

      evidence: {
        score: risk.score,
        classification: riskLevel,
        highestRiskComponent: highestRisk,
        components: risk.components,
      },
    });
  }

  // -----------------------------------------------
  // 3. PROJECT DELAY RISK RULES
  // -----------------------------------------------

  const delayCategory = getDelayRiskCategory(
    delayRisk.score
  );

  const delayRules = {
    CRITICAL: {
      priority: "CRITICAL",
      title: "Review critical project delay exposure",
      action:
        "Conduct an immediate schedule review. Examine open urgent " +
        "tasks, milestone slippage, timeline consumption and resource " +
        "constraints. Agree recovery actions with accountable owners.",
    },

    HIGH: {
      priority: "HIGH",
      title: "Address elevated schedule risk",
      action:
        "Identify tasks and milestones requiring attention and agree " +
        "schedule mitigation measures with their owners.",
    },

    MODERATE: {
      priority: "MEDIUM",
      title: "Monitor project schedule pressure",
      action:
        "Review timeline consumption, open urgent tasks, milestone " +
        "slippage and resource constraints during the next review.",
    },
  };

  const delayRule = delayRules[delayCategory];

  if (delayRule) {
    add({
      ruleId: `DELAY_RISK_${delayCategory}`,
      category: "SCHEDULE",
      priority: delayRule.priority,
      title: delayRule.title,

      description:
        `Delay risk is ${delayRisk.score}/100 (${delayCategory}).`,

      recommendedAction: delayRule.action,
      sourceMetric: "delayRisk",

      evidence: {
        score: delayRisk.score,
        classification: delayCategory,
        indicators: delayRisk.indicators,
        disclaimer: delayRisk.disclaimer,
      },
    });
  }

  // -----------------------------------------------
  // 4. DATA QUALITY: MISSING FIELDS
  // -----------------------------------------------

  const missingFields = uniqueFields(
    dataQuality.missingFields
  );

  if (missingFields.length > 0) {
    add({
      ruleId: "DATA_QUALITY_MISSING_FIELDS",
      category: "DATA_QUALITY",
      priority: "HIGH",

      title: "Complete missing project information",

      description:
        `${missingFields.length} missing project information item(s) found.`,

      recommendedAction:
        `Complete the following information: ${missingFields.join(", ")}.`,

      sourceMetric: "dataQuality",

      evidence: {
        qualityScore: dataQuality.qualityScore,
        missingFields,
        missingFieldCount: missingFields.length,
      },
    });
  }

  // -----------------------------------------------
  // 5. DATA QUALITY: CONSISTENCY ISSUES
  // -----------------------------------------------

  const consistencyIssues = uniqueFields(
    dataQuality.consistencyIssues
  );

  if (consistencyIssues.length > 0) {
    add({
      ruleId: "DATA_QUALITY_CONSISTENCY",
      category: "DATA_QUALITY",
      priority: "HIGH",

      title: "Resolve project data inconsistencies",

      description:
        `${consistencyIssues.length} consistency issue(s) found.`,

      recommendedAction:
        "Investigate and correct the reported inconsistencies, then " +
        "verify the affected project or task records.",

      sourceMetric: "dataQuality",

      evidence: {
        consistencyIssues,
        consistencyIssueCount: consistencyIssues.length,
      },
    });
  }

  // -----------------------------------------------
  // 6. DATA QUALITY: INCOMPLETE INFORMATION
  // -----------------------------------------------

  if (
    dataQuality.isComplete === false &&
    missingFields.length === 0 &&
    consistencyIssues.length === 0
  ) {
    add({
      ruleId: "DATA_QUALITY_REVIEW",
      category: "DATA_QUALITY",
      priority: "MEDIUM",

      title: "Review project data completeness",

      description:
        "Project information is incomplete, but no specific issues were supplied.",

      recommendedAction:
        "Review the project information and rerun the data quality assessment.",

      sourceMetric: "dataQuality",

      evidence: {
        qualityScore: dataQuality.qualityScore,
        completeness: dataQuality.completeness,
        isComplete: false,
      },
    });
  }

  // -----------------------------------------------
  // SORT BY PRIORITY
  // -----------------------------------------------

  return recommendations.sort(
    (a, b) =>
      PRIORITY_ORDER[a.priority] -
      PRIORITY_ORDER[b.priority]
  );
}
