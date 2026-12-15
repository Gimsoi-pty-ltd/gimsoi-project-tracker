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
  getProjectDataQuality,
} from "./dataQuality.service.js";

export async function getIntelligenceSummary(
  projectId
) {
  const [
    health,
    risk,
    delayRisk,
    dataQuality,
  ] = await Promise.all([
    getProjectHealthScore(projectId),
    getProjectRiskScore(projectId),
    getProjectDelayRisk(projectId),
    getProjectDataQuality(projectId),
  ]);

  return {
    projectId,

    generatedAt:
      new Date().toISOString(),

    mode: "PROXY",

    health,
    risk,
    delayRisk,
    dataQuality,
  };
}