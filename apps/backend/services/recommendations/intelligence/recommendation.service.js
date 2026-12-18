import { getIntelligenceSummary } from "../../intelligence/intelligenceSummary.service.js";

import { getProjectConfidence } from "../../intelligence/confidence.service.js";

import {
  buildProjectRecommendations,
  evaluateRecommendationGovernance,
} from "./recommendation.rules.js";

const isValidScore = (value) =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 100;

/**
 * Summarises generated recommendations by priority.
 */
function summarize(recommendations) {
  const byPriority = {
    CRITICAL: 0,
    HIGH: 0,
    MEDIUM: 0,
  };

  for (const { priority } of recommendations) {
    if (Object.hasOwn(byPriority, priority)) {
      byPriority[priority]++;
    }
  }

  return {
    total: recommendations.length,
    byPriority,
  };
}

/**
 * Generates project recommendations using the existing
 * Health, Risk, Delay Risk, Confidence and Data Quality services.
 */
export async function generateProjectRecommendations(projectId) {
  // Validate project ID.
  if (
    projectId === undefined ||
    projectId === null ||
    !String(projectId).trim()
  ) {
    throw new TypeError("A valid project ID is required.");
  }

  const normalizedProjectId = String(projectId).trim();

  // Retrieve all existing intelligence calculations.
  const [intelligence, confidence] = await Promise.all([
    getIntelligenceSummary(normalizedProjectId),
    getProjectConfidence(normalizedProjectId),
  ]);

  const {
    health,
    risk,
    delayRisk,
    dataQuality,
  } = intelligence;

  // Collect the required scores.
  const inputs = {
    health: health?.score,
    risk: risk?.score,
    delayRisk: delayRisk?.score,
    confidence: confidence?.confidenceScore,
    dataQuality: dataQuality?.qualityScore,
  };

  // Identify unavailable or invalid intelligence.
  const unavailableInputs = Object.entries(inputs)
    .filter(([, value]) => !isValidScore(value))
    .map(([name]) => name);

  // Evaluate confidence governance and missing inputs.
  const governance = evaluateRecommendationGovernance(
    inputs.confidence,
    unavailableInputs
  );

  const {
    confidenceBand,
    held,
  } = governance;

  const warnings = [];

  // Identify proxy-based intelligence.
  if (intelligence?.mode === "PROXY") {
    warnings.push(
      "Recommendations use indicative Sprint 5 PROXY calculations."
    );
  }

  // Missing or invalid intelligence.
  if (unavailableInputs.length > 0) {
    warnings.push(
      `Generation held. Unavailable inputs: ${unavailableInputs.join(", ")}.`
    );
  }

  // Confidence restrictions.
  if (confidenceBand === "VERIFY") {
    warnings.push(
      "Project manager verification is required."
    );
  }

  if (confidenceBand === "RESTRICTED") {
    warnings.push(
      "Recommendations are advisory due to restricted confidence."
    );
  }

  if (confidenceBand === "HOLD") {
    warnings.push(
      "Confidence is below 60. Recommendation generation is on HOLD."
    );
  }

  if (confidenceBand === "UNAVAILABLE") {
    warnings.push(
      "Confidence information is unavailable. Recommendation generation is on HOLD."
    );
  }

  // Data quality warning.
  if (dataQuality?.isComplete === false) {
    warnings.push(
      "Project data quality is incomplete."
    );
  }

  // Generate recommendations only when governance permits.
  const recommendations = held
    ? []
    : buildProjectRecommendations({
        projectId: normalizedProjectId,
        health,
        risk,
        delayRisk,
        dataQuality,
        confidenceScore: inputs.confidence,
        confidenceBand,
      });

  // Determine generation outcome.
  const generationStatus = held
    ? "HELD"
    : recommendations.length > 0
      ? "GENERATED"
      : "NO_ACTION_REQUIRED";

  return {
    projectId: normalizedProjectId,

    generatedAt: new Date().toISOString(),

    engine: "RULE_BASED_V1",

    sourceMode: intelligence?.mode ?? "UNKNOWN",

    generationStatus,

    governance: {
      confidenceScore: inputs.confidence,

      confidenceLevel:
        confidence?.confidenceLevel ?? "UNAVAILABLE",

      confidenceBand,

      humanReviewRequired: true,

      pmVerificationRequired:
        confidenceBand !== "FULL",

      automatedActionsAllowed: false,
    },

    inputs: {
      health,
      risk,
      delayRisk,
      confidence,
      dataQuality,
    },

    summary: summarize(recommendations),

    recommendations,

    warnings,
  };
}
