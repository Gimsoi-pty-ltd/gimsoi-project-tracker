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

  const totalTasks = project.tasks.length;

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

  const milestoneHealth = null;

  const dependencyHealth = null;

  const resourceHealth = null;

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

if (hasUnavailableComponent) {
  return {
    projectId,
    score: null,
    status: "INCOMPLETE",
    message: "Incomplete / Score unavailable",
    components,
  };
}

const score = calculateHealthScore(components);

return {
  projectId,
  score,
  status: getHealthStatus(score),
  components,
};
}