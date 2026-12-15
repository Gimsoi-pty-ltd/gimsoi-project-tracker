import prisma from "../../lib/prisma.js";

export async function getProjectDataQuality(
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
        sprints: true,
      },
    });

  if (!project) {
    throw new Error(
      "Project not found"
    );
  }

  const missingFields = [];
  const consistencyIssues = [];

  /**
   * Mandatory project fields
   */

  if (!project.name) {
    missingFields.push(
      "Project Name"
    );
  }

  if (!project.status) {
    missingFields.push(
      "Status"
    );
  }

  if (!project.startDate) {
    missingFields.push(
      "Start Date"
    );
  }

  if (!project.endDate) {
    missingFields.push(
      "Due Date"
    );
  }

  /**
   * Sprint 5 milestone proxy support
   */

  const hasMilestoneData =
    Boolean(project.milestones) ||
    project.phases.length > 0;

  if (!hasMilestoneData) {
    missingFields.push(
      "Milestone Information"
    );
  }

  /**
   * Project validation
   */

  if (
    project.startDate &&
    project.endDate &&
    project.startDate >
      project.endDate
  ) {
    consistencyIssues.push(
      "Project start date occurs after due date"
    );
  }

  /**
   * Task validation
   */

  for (const task of project.tasks) {
    if (
      task.status === "DONE" &&
      !task.completedAt
    ) {
      consistencyIssues.push(
        `Task ${task.id} is DONE but missing completedAt`
      );
    }

    if (
      task.completedAt &&
      task.createdAt &&
      task.completedAt <
        task.createdAt
    ) {
      consistencyIssues.push(
        `Task ${task.id} completion date occurs before creation date`
      );
    }

    if (
      task.dueDate &&
      task.createdAt &&
      task.dueDate <
        task.createdAt
    ) {
      consistencyIssues.push(
        `Task ${task.id} due date occurs before creation date`
      );
    }
  }

  /**
   * Completeness Score
   */

  const totalRequiredFields = 5;

  const populatedFields =
    totalRequiredFields -
    missingFields.length;

  const completeness =
    (
      (populatedFields /
        totalRequiredFields) *
      100
    );

  const qualityScore =
    Number(
      completeness.toFixed(2)
    );

  /**
   * Data Quality Risk
   */

  const dataQualityRisk =
    Number(
      (
        100 - qualityScore
      ).toFixed(2)
    );

  return {
    qualityScore,

    dataQualityRisk,

    completeness:
      qualityScore,

    missingFields,

    missingFieldCount:
      missingFields.length,

    consistencyIssues,

    consistencyIssueCount:
      consistencyIssues.length,

    isComplete:
      missingFields.length ===
        0 &&
      consistencyIssues.length ===
        0,
  };
}