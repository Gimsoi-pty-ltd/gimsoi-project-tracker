import prisma from "../../lib/prisma.js";
import { NotFoundError } from "../../utils/errors.js";

import {
  getDelayRiskCategory,
} from "../../utils/intelligence/classifications.js";

import {
  calculateMilestoneRiskProxy,
} from "./proxy/MilestoneProxy.js";

import {
  calculateResourceRiskProxy,
} from "./proxy/ResourceProxy.js";

/**
 * Sprint 5 Proxy Delay Risk
 *
 * Formula:
 * (0.40 × Timeline Consumption)
 * +
 * (0.30 × Open Critical Tasks)
 * +
 * (0.20 × Milestone Slippage)
 * +
 * (0.10 × Resource Constraints)
 */

export async function getProjectDelayRisk(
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

  const eligibleTasks =
    project.tasks.filter(
      (task) =>
        task.status !==
        "CANCELLED"
    );

  const activeTasks =
    eligibleTasks.filter(
      (task) =>
        task.status !== "DONE"
    );

  /**
   * Timeline Consumption Proxy
   */

  const timelineConsumption =
    eligibleTasks.length === 0
      ? 0
      : Math.min(
          100,
          (
            activeTasks.length /
            eligibleTasks.length
          ) * 100
        );

  /**
   * Open Critical Tasks Proxy
   * Using URGENT tasks.
   */

  const openUrgentTasks =
    activeTasks.filter(
      (task) =>
        task.priority ===
        "URGENT"
    );

  const openCriticalTasks =
    activeTasks.length === 0
      ? 0
      : Math.min(
          100,
          (
            openUrgentTasks.length /
            activeTasks.length
          ) * 200
        );

  /**
   * Milestone Slippage Proxy
   */

  const milestoneSlippage =
    calculateMilestoneRiskProxy(
      project.phases
    ) ?? 0;

  /**
   * Resource Constraint Proxy
   */

  const resourceConstraints =
    calculateResourceRiskProxy(
      project.tasks
    ) ?? 0;

  const score =
    (
      0.40 *
      timelineConsumption
    ) +
    (
      0.30 *
      openCriticalTasks
    ) +
    (
      0.20 *
      milestoneSlippage
    ) +
    (
      0.10 *
      resourceConstraints
    );

  const finalScore =
    Number(
      score.toFixed(2)
    );

  return {
    projectId,

    score: finalScore,

    category:
      getDelayRiskCategory(
        finalScore
      ),

    mode: "PROXY",

    disclaimer:
      "Uses Sprint 5 proxy calculations for timeline consumption, milestone slippage and resource constraints.",

    indicators: {
      timelineConsumption:
        Number(
          timelineConsumption.toFixed(
            2
          )
        ),

      openCriticalTasks:
        Number(
          openCriticalTasks.toFixed(
            2
          )
        ),

      milestoneSlippage:
        Number(
          milestoneSlippage.toFixed(
            2
          )
        ),

      resourceConstraints:
        Number(
          resourceConstraints.toFixed(
            2
          )
        ),
    },
  };
}