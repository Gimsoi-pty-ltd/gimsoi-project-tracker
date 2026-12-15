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

  /**
   * Sprint 5 Proxy Schedule Health
   *
   * Completion Rate:
   * DONE / Eligible
   */

  const eligibleTasks =
    project.tasks.filter(
      (task) =>
        task.status !==
        "CANCELLED"
    );

  const completedTasks =
    eligibleTasks.filter(
      (task) =>
        task.status === "DONE"
    );

  const scheduleHealth =
    eligibleTasks.length === 0
      ? 0
      : (
          completedTasks.length /
          eligibleTasks.length
        ) * 100;

  const milestoneHealth =
    calculateMilestoneHealthProxy(
      project.phases
    ) ?? 0;

  const dependencyHealth =
    calculateDependencyHealthProxy(
      project.tasks
    ) ?? 0;

  const resourceHealth =
    calculateResourceHealthProxy(
      project.tasks
    ) ?? 0;

  const score =
    (
      0.35 *
      scheduleHealth
    ) +
    (
      0.30 *
      milestoneHealth
    ) +
    (
      0.20 *
      dependencyHealth
    ) +
    (
      0.15 *
      resourceHealth
    );

  const finalScore =
    Number(
      score.toFixed(2)
    );

  return {
    projectId,

    score: finalScore,

    status:
      getHealthStatus(
        finalScore
      ),

    mode: "PROXY",

    components: {
      scheduleHealth:
        Number(
          scheduleHealth.toFixed(
            2
          )
        ),

      milestoneHealth:
        Number(
          milestoneHealth.toFixed(
            2
          )
        ),

      dependencyHealth:
        Number(
          dependencyHealth.toFixed(
            2
          )
        ),

      resourceHealth:
        Number(
          resourceHealth.toFixed(
            2
          )
        ),
    },
  };
}