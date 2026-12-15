import prisma from "../../lib/prisma.js";
import { NotFoundError } from "../../utils/errors.js";

import {
  getHealthStatus,
} from "../../utils/intelligence/classifications.js";

import {
  calculateMilestoneHealthProxy,
} from "./proxy/MilestoneProxy.js";

import {
  calculateDependencyHealthProxy,
} from "./proxy/DependencyProxy.js";

import {
  calculateResourceHealthProxy,
} from "./proxy/ResourceProxy.js";

export async function getProjectHealthScore(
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

  if (!project) {
    throw new NotFoundError(
      "Project not found"
    );
  }

  const scheduleHealth = 70;

  const milestoneHealth =
    calculateMilestoneHealthProxy(
      project.phases
    );

  const dependencyHealth =
    calculateDependencyHealthProxy(
      project.tasks
    );

  const resourceHealth =
    calculateResourceHealthProxy(
      project.tasks
    );

  const score =
    (
      0.35 * scheduleHealth
    ) +
    (
      0.30 * milestoneHealth
    ) +
    (
      0.20 * dependencyHealth
    ) +
    (
      0.15 * resourceHealth
    );

  return {
    projectId,

    score:
      Number(
        score.toFixed(2)
      ),

    status:
      getHealthStatus(
        score
      ),

    mode: "PROXY",

    components: {
      scheduleHealth,
      milestoneHealth,
      dependencyHealth,
      resourceHealth,
    },
  };
}