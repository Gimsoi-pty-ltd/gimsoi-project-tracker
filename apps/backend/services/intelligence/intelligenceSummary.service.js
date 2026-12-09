import { getProjectHealthScore } from "./healthScore.service.js";
import { getProjectRiskScore } from "./riskScore.service.js";
import { getProjectDelayRisk } from "./delayRisk.service.js";
import { getProjectConfidence } from "./confidence.service.js";

export async function getIntelligenceSummary(projectId) {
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

  const intelligenceStatus =
    health?.status === "INCOMPLETE" ||
    health?.status === "UNAVAILABLE" ||

    risk?.status === "INCOMPLETE" ||
    risk?.status === "UNAVAILABLE" ||
    risk?.level === "UNAVAILABLE" ||

    delayRisk?.status === "INCOMPLETE" ||
    delayRisk?.status === "UNAVAILABLE" ||
    delayRisk?.category === "UNAVAILABLE"

      ? "PARTIAL"
      : "COMPLETE";

  return {
    projectId,
    generatedAt: new Date().toISOString(),
    intelligenceStatus,
    health,
    risk,
    delayRisk,
    confidence,
  };
}