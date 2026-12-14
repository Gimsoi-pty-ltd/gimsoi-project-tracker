import prisma from "../../lib/prisma.js";
import { NotFoundError } from "../../utils/errors.js";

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

  const snapshotDate =
    new Date();

  //
  // SCHEDULE HEALTH
  //

  const completedTasks =
    project.tasks.filter(
      (task) =>
        task.status === "DONE" &&
        task.dueDate &&
        task.completedAt
    );

  const onTimeCompletedTasks =
    completedTasks.filter(
      (task) =>
        task.completedAt <=
        task.dueDate
    );

  const otcr =
    completedTasks.length > 0
      ? (
          onTimeCompletedTasks.length /
          completedTasks.length
        ) * 100
      : null;

  const activeTasks =
    project.tasks.filter(
      (task) =>
        task.status !== "DONE" &&
        task.status !== "CANCELLED" &&
        task.dueDate
    );

  const overdueTasks =
    activeTasks.filter(
      (task) =>
        task.dueDate <
        snapshotDate
    );

  const oatr =
    activeTasks.length > 0
      ? (
          overdueTasks.length /
          activeTasks.length
        ) * 100
      : null;

  const sas =
    oatr !== null
      ? Math.max(
          0,
          100 - oatr
        )
      : null;

  //
  // SVS unavailable until
  // baseline duration and
  // forecast completion dates
  // are implemented.
  //

  const svs = null;

  let scheduleHealth =
    null;

  if (
    otcr !== null &&
    sas !== null &&
    svs !== null
  ) {
    scheduleHealth =
      (0.50 * otcr) +
      (0.35 * sas) +
      (0.15 * svs);
  }

  //
  // MILESTONE HEALTH
  // Not Available
  //

  const milestoneHealth =
    null;

  //
  // DEPENDENCY HEALTH
  // Not Available
  //

  const dependencyHealth =
    null;

  //
  // RESOURCE HEALTH
  // Not Available
  //

  const resourceHealth =
    null;

  const components = {
    scheduleHealth,
    milestoneHealth,
    dependencyHealth,
    resourceHealth,
  };

  const hasMissingComponent =
    Object.values(
      components
    ).some(
      (value) =>
        value === null ||
        value === undefined
    );

  if (
    hasMissingComponent
  ) {
    return {
      projectId,

      score: null,

      status:
        "INCOMPLETE",

      message:
        "Incomplete / Score unavailable",

      components,
    };
  }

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

  let status =
    "CRITICAL";

  if (
    score >= 80
  ) {
    status =
      "HEALTHY";
  } else if (
    score >= 60
  ) {
    status =
      "NEEDS_ATTENTION";
  }

  return {
    projectId,

    score,

    status,

    components,
  };
}