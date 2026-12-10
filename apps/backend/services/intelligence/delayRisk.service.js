import prisma from "../../lib/prisma.js";
import { NotFoundError } from "../../utils/errors.js";

export async function getProjectDelayRisk(
  projectId
) {console.log("DELAY RISK V2 LOADED");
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

  if (
    process.env.USE_PROXY_METRICS !==
    "true"
  ) {
    return {
      projectId,
      score: null,
      category: "UNAVAILABLE",
      message:
        "Prediction unavailable required data not recorded.",
      indicators: {
        timelineConsumption: null,
        openCriticalTasks: null,
        milestoneSlippage: null,
        resourceConstraints: null,
      },
    };
  }

  // Timeline Consumption

  const timelineConsumption =
    Math.min(
      100,
      (
        project.tasks.filter(
          (task) =>
            task.status !==
              "DONE" &&
            task.status !==
              "CANCELLED"
        ).length /
        Math.max(
          1,
          project.tasks.length
        )
      ) * 100
    );

  
  // Milestone Proxy

  const milestoneHealth =
    project.phases.length > 0
      ? (
          project.phases.filter(
            (p) =>
              p.status ===
              "COMPLETED"
          ).length /
          project.phases.length
        ) * 100
      : 0;

  const milestoneSlippage =
    100 -
    milestoneHealth;

  // Resource Proxy

  const activeTasks =
  project.tasks.filter(
    (task) =>
      task.status !== "DONE" &&
      task.status !== "CANCELLED"
  );

// NOW use activeTasks

const openCriticalTasks =
  Math.min(
    100,
    (
      project.tasks.filter(
        (task) =>
          task.priority === "URGENT" &&
          task.status !== "DONE" &&
          task.status !== "CANCELLED"
      ).length /
      Math.max(
        1,
        activeTasks.length
      )
    ) * 200
  );

  const workloads = {};

  activeTasks.forEach(
    (task) => {
      const resource =
        task.assigneeId ||
        "UNASSIGNED";

      workloads[
        resource
      ] =
        (
          workloads[
            resource
          ] || 0
        ) + 1;
    }
  );

  const maxWorkload =
    Math.max(
      0,
      ...Object.values(
        workloads
      )
    );

  const capacity = 10;

  const utilisation =
    (
      maxWorkload /
      capacity
    ) * 100;

  let resourceConstraints = 0;

  if (
    utilisation <= 85
  ) {
    resourceConstraints =
      0;
  } else if (
    utilisation <= 100
  ) {
    resourceConstraints =
      (
        utilisation -
        85
      ) * 2;
  } else if (
    utilisation <= 120
  ) {
    resourceConstraints =
      30 +
      (
        (
          utilisation -
          100
        ) * 2.5
      );
  } else {
    resourceConstraints =
      Math.min(
        100,
        80 +
        (
          utilisation -
          120
        )
      );
  }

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

  let category = "LOW";

  if (
    score >= 84.01
  ) {
    category =
      "CRITICAL";
  } else if (
    score >= 69.01
  ) {
    category =
      "HIGH";
  } else if (
    score >= 49.01
  ) {
    category =
      "MODERATE";
  }

  return {
    projectId,
    score,
    category,

    mode: "PROXY",

    indicators: {
      timelineConsumption,
      openCriticalTasks,
      milestoneSlippage,
      resourceConstraints,
    },
  };
}