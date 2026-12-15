import prisma from "../../lib/prisma.js";

import {
  getProjectDelayRisk,
} from "./delayRisk.service.js";

import {
  getProjectDataQuality,
} from "./dataQuality.service.js";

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

import { NotFoundError } from "../../utils/errors.js";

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
        phases: {
          include: {
            tasks: true,
          },
        },
      },
    });

  if (!project) {
    throw new NotFoundError(
      "Project not found"
    );
  }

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
    ) ?? 0;

  const dependencyRisk =
    calculateDependencyRiskProxy(
      project.tasks
    ) ?? 0;

  const resourceRisk =
    calculateResourceRiskProxy(
      project.tasks
    ) ?? 0;

  const delayRiskScore =
    delayRisk?.score ?? 0;

  const dataQualityRisk =
    quality?.dataQualityRisk ??
    0;

  const score =
    (
      0.30 *
      delayRiskScore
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
      dataQualityRisk
    );

  const finalScore =
    Number(
      score.toFixed(2)
    );

  return {
    projectId,

    score: finalScore,

    level:
      getRiskLevel(
        finalScore
      ),

    mode: "PROXY",

    components: {
      delayRisk:
        Number(
          delayRiskScore.toFixed(
            2
          )
        ),
      milestoneRisk:
        Number(
          milestoneRisk.toFixed(
            2
          )
        ),
      dependencyRisk:
        Number(
          dependencyRisk.toFixed(
            2
          )
        ),
      resourceRisk:
        Number(
          resourceRisk.toFixed(
            2
          )
        ),
      dataQualityRisk:
        Number(
          dataQualityRisk.toFixed(
            2
          )
        ),
    },
  };
}