import {
  getProjectDelayRisk,
} from "./delayRisk.service.js";

import {
  getProjectDataQuality,
} from "../dataQuality.service.js";

export async function getProjectRiskScore(
  projectId
) {
  const delayRisk =
    await getProjectDelayRisk(
      projectId
    );

  const dataQuality =
    await getProjectDataQuality(
      projectId
    );

  const milestoneRisk = null;

  const resourceConstraintRisk =
    null;

  const dependencyRisk = null;

  return {
    projectId,
    score: null,
    level: "UNAVAILABLE",
    message:
      "Risk score unavailable required data not recorded.",
    factors: {
      predictedDelayRisk:
        delayRisk.score,
      milestoneRisk,
      resourceConstraintRisk,
      dependencyRisk,
      dataQualityRisk:
        dataQuality.dataQualityRisk,
    },
  };
}