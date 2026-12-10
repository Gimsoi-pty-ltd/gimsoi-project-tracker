import prisma from "../../lib/prisma.js";

import { NotFoundError } from "../../utils/errors.js";

import { calculateHealthScore } from "../../utils/intelligence/healthCalculator.js";

import {
  getHealthStatus,
} from "../../utils/intelligence/classifications.js";

export async function getProjectHealthScore(projectId) {
  const project = await prisma.project.findUnique({
    where: {
      id: String(projectId),
    },
    include: {
      tasks: true,
      phases: true,
    },
  });

  if (!project) {
    throw new NotFoundError("Project not found");
  }

  const now = new Date();

const completedEligibleTasks =
  project.tasks.filter(
    (task) =>
      task.status === "DONE" &&
      task.dueDate &&
      task.completedAt
  );

const onTimeCompletedTasks =
  completedEligibleTasks.filter(
    (task) =>
      task.completedAt <= task.dueDate
  );

const otcr =
  completedEligibleTasks.length > 0
    ? (
        onTimeCompletedTasks.length /
        completedEligibleTasks.length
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
      task.dueDate < now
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
    ? Math.max(0, 100 - oatr)
    : null;

const svs = 100;

  const scheduleHealth =
  otcr !== null &&
  sas !== null
    ? (
        (0.50 * otcr) +
        (0.35 * sas) +
        (0.15 * svs)
      )
    : null;

let milestoneHealth = null;
let dependencyHealth = null;
let resourceHealth = null;

if (
  process.env.USE_PROXY_METRICS ===
  "true"
) {

  // Milestone Proxy
  const totalPhases =
    project.phases.length;

  const completedPhases =
    project.phases.filter(
      (phase) =>
        phase.status ===
        "COMPLETED"
    ).length;

  milestoneHealth =
    totalPhases > 0
      ? (
          completedPhases /
          totalPhases
        ) * 100
      : 0;

  // Dependency Proxy
  const activeTasksForDependency =
    project.tasks.filter(
      (task) =>
        task.status !==
          "DONE" &&
        task.status !==
          "CANCELLED"
    );

  const blockedTasks =
    activeTasksForDependency.filter(
      (task) =>
        task.status ===
          "BLOCKED" ||
        task.isBlocked
    );

  const btr =
    activeTasksForDependency.length > 0
      ? (
          blockedTasks.length /
          activeTasksForDependency.length
        ) * 100
      : 0;

  let bsp =
  blockedTasks.reduce(
    (total, task) => {
      switch (task.priority) {
        case "URGENT":
          return total + 25;

        case "HIGH":
          return total + 15;

        case "MEDIUM":
          return total + 8;

        case "LOW":
        default:
          return total + 3;
      }
    },
    0
  );

  bsp =
    Math.min(
      100,
      bsp
    );

  const dependencyRisk =
    Math.min(
      100,
      (
        0.60 * btr
      ) +
      (
        0.40 * bsp
      )
    );

  dependencyHealth =
    100 -
    dependencyRisk;

  // Resource Proxy
  const activeTasksByResource =
    {};

  activeTasksForDependency.forEach(
    (task) => {
      const key =
        task.assigneeId ||
        "UNASSIGNED";

      activeTasksByResource[
        key
      ] =
        (
          activeTasksByResource[
            key
          ] || 0
        ) + 1;
    }
  );

  const maxAssignedTasks =
    Math.max(
      0,
      ...Object.values(
        activeTasksByResource
      )
    );

  const capacity = 10;

  const utilisation =
    (
      maxAssignedTasks /
      capacity
    ) * 100;

  let rcr = 0;

  if (
    utilisation <= 85
  ) {
    rcr = 0;
  } else if (
    utilisation <= 100
  ) {
    rcr =
      (
        utilisation -
        85
      ) * 2;
  } else if (
    utilisation <= 120
  ) {
    rcr =
      30 +
      (
        (
          utilisation -
          100
        ) * 2.5
      );
  } else {
    rcr =
      Math.min(
        100,
        80 +
        (
          utilisation -
          120
        )
      );
  }

  resourceHealth =
    100 - rcr;
}

  const components = {
  scheduleHealth,
  milestoneHealth,
  dependencyHealth,
  resourceHealth,
};

const hasUnavailableComponent =
  Object.values(components).some(
    (value) => value === null || value === undefined
  );

if (
  process.env.USE_PROXY_METRICS !==
    "true" &&
  hasUnavailableComponent
) {
  return {
    projectId,
    score: null,
    status: "INCOMPLETE",
    message:
      "Incomplete / Score unavailable",
    components,
  };
}

const score = calculateHealthScore(components);

return {
  projectId,
  score,
  status: getHealthStatus(score),

  mode:
    process.env
      .USE_PROXY_METRICS === "true"
      ? "PROXY"
      : "PRODUCTION",

  disclaimer:
    process.env
      .USE_PROXY_METRICS === "true"
      ? "Milestone, Dependency and Resource scores are proxy calculations for Sprint 5 testing."
      : null,

  components,
};
}