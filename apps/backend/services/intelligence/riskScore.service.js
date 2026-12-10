import {
  getProjectDelayRisk,
} from "./delayRisk.service.js";

import {
  getProjectDataQuality,
} from "../dataQuality.service.js";

import {
  getProjectHealthScore,
} from "./healthScore.service.js";

import {
  getRiskLevel,
} from "../../utils/intelligence/classifications.js";

export async function getProjectRiskScore(
  projectId
) {
  const delayRisk =
    await getProjectDelayRisk(
      projectId
    );

  const health =
    await getProjectHealthScore(
      projectId
    );

  const dataQuality =
    await getProjectDataQuality(
      projectId
    );

  //
  // Production Mode
  //
  if (
    process.env.USE_PROXY_METRICS !==
      "true"
  ) {
    return {
      projectId,
      score: null,
      level: "UNAVAILABLE",
      message:
        "Risk score unavailable required data not recorded.",
      factors: {
        predictedDelayRisk:
          delayRisk.score,

        milestoneRisk:
          null,

        resourceConstraintRisk:
          null,

        dependencyRisk:
          null,

        dataQualityRisk:
          dataQuality.dataQualityRisk,
      },
    };
  }

  //
  // Proxy Mode
  //

  const milestoneRisk =
    100 -
    health.components
      .milestoneHealth;

  const dependencyRisk =
    100 -
    health.components
      .dependencyHealth;

  const resourceConstraintRisk =
    100 -
    health.components
      .resourceHealth;

  const predictedDelayRisk =
    delayRisk.score;

  const dataQualityRisk =
    dataQuality.dataQualityRisk;

  const score =
    (
      0.30 *
      predictedDelayRisk
    ) +
    (
      0.25 *
      milestoneRisk
    ) +
    (
      0.20 *
      resourceConstraintRisk
    ) +
    (
      0.15 *
      dependencyRisk
    ) +
    (
      0.10 *
      dataQualityRisk
    );

  return {
    projectId,

    score,

    level:
      getRiskLevel(
        score
      ),

    mode: "PROXY",

    disclaimer:
      "Milestone, Dependency and Resource factors are proxy calculations for Sprint 5 testing.",

    factors: {
      predictedDelayRisk,

      milestoneRisk,

      resourceConstraintRisk,

      dependencyRisk,

      dataQualityRisk,
    },
  };
}