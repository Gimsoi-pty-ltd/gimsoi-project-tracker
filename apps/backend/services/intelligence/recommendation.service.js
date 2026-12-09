import {
  getProjectHealthScore,
} from "./healthScore.service.js";

import {
  getProjectRiskScore,
} from "./riskScore.service.js";

import {
  getProjectDelayRisk,
} from "./delayRisk.service.js";

import {
  getProjectConfidence,
} from "./confidence.service.js";

export async function getRecommendations(
  projectId
) {
  const [
    health,
    risk,
    delayRisk,
    confidence,
  ] = await Promise.all([
    getProjectHealthScore(projectId),
    getProjectRiskScore(projectId),
    getProjectDelayRisk(projectId),
    getProjectConfidence(projectId),
  ]);

  const recommendations = [];

  // ==================================================
  // CONFIDENCE RECOMMENDATIONS
  // ==================================================

  if (
    confidence?.confidenceScore !== undefined &&
    confidence.confidenceScore < 60
  ) {
    recommendations.push({
      priority: "CRITICAL",
      recommendation:
        "Complete missing project data before enabling AI recommendations.",
      source: "Confidence Framework",
    });
  }

  if (
    confidence?.components?.completeness !== undefined &&
    confidence.components.completeness < 80
  ) {
    recommendations.push({
      priority: "HIGH",
      recommendation:
        "Populate missing mandatory project tracker fields.",
      source: "Data Quality",
    });
  }

  // ==================================================
  // PROJECT HEALTH
  // ==================================================

  if (
    health?.status === "INCOMPLETE"
  ) {
    recommendations.push({
      priority: "HIGH",
      recommendation:
        "Complete milestone, dependency and resource inputs before calculating project health.",
      source: "Project Health",
    });
  }

  if (
    health?.score !== null &&
    health?.score !== undefined &&
    health.score < 60
  ) {
    recommendations.push({
      priority: "HIGH",
      recommendation:
        "Investigate project performance issues and implement recovery actions.",
      source: "Project Health",
    });
  }

  // ==================================================
  // RISK
  // ==================================================

  if (
    risk?.status === "UNAVAILABLE" ||
    risk?.level === "UNAVAILABLE"
  ) {
    recommendations.push({
      priority: "HIGH",
      recommendation:
        "Resolve missing risk inputs before evaluating project exposure.",
      source: "Risk Engine",
    });
  }

  if (
    risk?.score !== null &&
    risk?.score !== undefined &&
    risk.score > 70
  ) {
    recommendations.push({
      priority: "HIGH",
      recommendation:
        "Escalate project review and implement risk mitigation actions.",
      source: "Risk Assessment",
    });
  }

  // ==================================================
  // DELAY RISK
  // ==================================================

  if (
    delayRisk?.status === "UNAVAILABLE" ||
    delayRisk?.category ===
      "UNAVAILABLE"
  ) {
    recommendations.push({
      priority: "HIGH",
      recommendation:
        "Provide the missing data required for delay prediction.",
      source: "Predictive Analytics",
    });
  }

  if (
    delayRisk?.score !== null &&
    delayRisk?.score !== undefined &&
    delayRisk.score > 70
  ) {
    recommendations.push({
      priority: "HIGH",
      recommendation:
        "Review schedule constraints and address delivery bottlenecks.",
      source: "Delay Prediction",
    });
  }

  // ==================================================
  // DEFAULT RECOMMENDATION
  // ==================================================

  if (recommendations.length === 0) {
    recommendations.push({
      priority: "LOW",
      recommendation:
        "No critical issues detected. Continue standard project monitoring.",
      source: "Intelligence Engine",
    });
  }

  return {
    projectId,

    generatedAt:
      new Date().toISOString(),

    recommendationCount:
      recommendations.length,

    confidenceLevel:
      confidence?.confidenceLevel ??
      "UNKNOWN",

    recommendations,
  };
}