import prisma from "../../lib/prisma.js";
import { NotFoundError } from "../../utils/errors.js";
import { getProjectDataQuality } from "../dataQuality.service.js";

function calculateFreshness(lastUpdated) {
  const hoursSinceUpdate =
    (Date.now() - new Date(lastUpdated).getTime()) /
    (1000 * 60 * 60);

  if (hoursSinceUpdate <= 24) {
    return 100;
  }

  if (hoursSinceUpdate >= 168) {
    return 0;
  }

  return (
    ((168 - hoursSinceUpdate) /
      (168 - 24)) *
    100
  );
}

function getConfidenceLevel(score) {
  if (score >= 80) {
    return "HIGH";
  }

  if (score >= 75) {
    return "MEDIUM_VERIFY";
  }

  if (score >= 60) {
    return "MEDIUM_RESTRICTED";
  }

  return "LOW_HOLD";
}

export async function getProjectConfidence(projectId) {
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

  const dataQuality =
    await getProjectDataQuality(
      projectId
    );

  const completeness =
    Number(
      dataQuality?.completeness ?? 0
    );

  const freshness =
    calculateFreshness(
      project.updatedAt
    );

  const consistency =
    dataQuality?.consistencyIssues?.length === 0
      ? 100
      : 50;

  // Placeholder until traceability system exists
  const traceability = 100;

  const missingComponents = [];

  if (dataQuality?.completeness == null) {
    missingComponents.push(
      "completeness"
    );
  }

  const confidenceScore =
    (0.40 * completeness) +
    (0.25 * freshness) +
    (0.20 * consistency) +
    (0.15 * traceability);

  const confidenceLevel =
    getConfidenceLevel(
      confidenceScore
    );

  return {
    projectId,

    confidenceScore:
      Math.round(
        confidenceScore * 100
      ) / 100,

    confidenceLevel,

    components: {
      completeness,
      freshness,
      consistency,
      traceability,
    },

    governance: {
      recommendationsAllowed:
        confidenceScore >= 80,

      requiresVerification:
        confidenceScore >= 75 &&
        confidenceScore < 80,

      restricted:
        confidenceScore >= 60 &&
        confidenceScore < 75,

      hold:
        confidenceScore < 60,
    },

    metadata: {
      formula:
        "(0.40 × Completeness) + (0.25 × Freshness) + (0.20 × Consistency) + (0.15 × Traceability)",

      missingComponents,

      canGenerateConfidence:
        true,
    },
  };
}