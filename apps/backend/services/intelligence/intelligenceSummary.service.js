import { getProjectHealthScore } from "./healthScore.service.js";
import { getProjectRiskScore } from "./riskScore.service.js";
import { getProjectDelayRisk } from "./delayRisk.service.js";
import { getProjectConfidence } from "./confidence.service.js";

export async function getIntelligenceSummary(
  projectId
) {
  const health =
    await getProjectHealthScore(
      projectId
    );

  const risk =
    await getProjectRiskScore(
      projectId
    );

  const delayRisk =
    await getProjectDelayRisk(
      projectId
    );

  const confidence =
    await getProjectConfidence(
      projectId
    );

  return {
    projectId,

    generatedAt:
      new Date().toISOString(),

    health,

    risk,

    delayRisk,

    confidence,
  };
}