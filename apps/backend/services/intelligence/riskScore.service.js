import {
  getProjectDelayRisk,
} from "./delayRisk.service.js";

import {
  getProjectDataQuality,
} from "../data-quality/dataQuality.service.js";

import {
  calculateMilestoneRiskProxy,
} from "./proxy/MilestoneProxy.js";

import {
  calculateDependencyRiskProxy,
} from "./proxy/DependencyProxy.js";

import {
  calculateResourceRiskProxy,
} from "./proxy/ResourceProxy.js";

import {
  getRiskLevel,
} from "../../utils/intelligence/classifications.js";

import prisma
  from "../../lib/prisma.js";

export async function getProjectRiskScore(
  projectId
) {
  const project =
    await prisma.project.findUnique({
      where: {
        id: String(projectId),
      },
      include: {
        tasks: true,
        phases: true,
      },
    });

  const delayRisk =
    await getProjectDelayRisk(
      projectId
    );

  const quality =
    await getProjectDataQuality(
      projectId
    );

  const milestoneRisk =
    calculateMilestoneRiskProxy(
      project.phases
    );

  const dependencyRisk =
    calculateDependencyRiskProxy(
      project.tasks
    );

  const resourceRisk =
    calculateResourceRiskProxy(
      project.tasks
    );

  const score =
    (
      0.30 *
      delayRisk.score
    ) +
    (
      0.25 *
      milestoneRisk
    ) +
    (
      0.20 *
      resourceRisk
    ) +
    (
      0.15 *
      dependencyRisk
    ) +
    (
      0.10 *
      quality.dataQualityRisk
    );

  return {
    projectId,

    score:
      Number(
        score.toFixed(2)
      ),

    level:
      getRiskLevel(
        score
      ),

    mode: "PROXY",
  };
}