import prisma from "../../lib/prisma.js";
import { NotFoundError } from "../../utils/errors.js";

export async function getProjectDelayRisk(
  projectId
) {
  const project =
    await prisma.project.findUnique({
      where: {
        id: String(projectId),
      },
    });

  if (!project) {
    throw new NotFoundError(
      "Project not found"
    );
  }

  const milestoneRisk = null;

  const resourceConstraintRisk =
    null;

  const milestoneSlippage =
    milestoneRisk;

  const resourceConstraints =
    resourceConstraintRisk;

  return {
    projectId,
    score: null,
    category: "UNAVAILABLE",
    message:
      "Prediction unavailable required data not recorded.",
    indicators: {
      timelineConsumption: null,
      openCriticalTasks: null,
      milestoneSlippage,
      resourceConstraints,
    },
  };
}
