import prisma from "../lib/prisma.js";
import { NotFoundError } from "../utils/errors.js";

const MANDATORY_FIELDS = [
  "name",
  "createdByUserId",
  "status",
  "startDate",
  "endDate",
  "milestones",
];

function getMissingFields(project) {
  const missingFields = [];

  if (!project.name) {
    missingFields.push("Project Name");
  }

  if (!project.createdByUserId) {
    missingFields.push("Project Owner");
  }

  if (!project.status) {
    missingFields.push("Project Status");
  }

  if (!project.startDate) {
    missingFields.push("Project Start Date");
  }

  if (!project.endDate) {
    missingFields.push("Project Due Date");
  }

  if (!project.milestones) {
    missingFields.push("Milestone Information");
  }

  return missingFields;
}

function getConsistencyIssues(project) {
  const issues = [];

  if (
    project.startDate &&
    project.endDate &&
    project.startDate > project.endDate
  ) {
    issues.push(
      "Project Start Date occurs after Project Due Date"
    );
  }

  return issues;
}

function calculateDataQualityRisk(
  totalFields,
  missingFields
) {
  return (
    (missingFields.length /
      totalFields) *
    100
  );
}

export async function getProjectDataQuality(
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

  const missingFields =
    getMissingFields(project);

  const consistencyIssues =
    getConsistencyIssues(project);

  const completeness =
    (
      (
        MANDATORY_FIELDS.length -
        missingFields.length
      ) /
      MANDATORY_FIELDS.length
    ) * 100;

  const risk =
    calculateDataQualityRisk(
      MANDATORY_FIELDS.length,
      missingFields
    );

  return {
    qualityScore: 100 - risk,

    dataQualityRisk: risk,

    completeness,

    missingFieldCount:
      missingFields.length,

    missingFields,

    consistencyIssues,

    isComplete:
      missingFields.length === 0,
  };
}