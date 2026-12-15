import prisma from "../../lib/prisma.js";
import { NotFoundError } from "../../utils/errors.js";
import { getProjectDataQuality } from "./dataQuality.service.js";

// --- Freshness (Section 9.1): 24h => 100, 168h => 0, linear between ---
export function calculateFreshness(lastUpdated) {
  if (!lastUpdated) return 0;

  const hoursSinceUpdate =
    (Date.now() - new Date(lastUpdated).getTime()) / (1000 * 60 * 60);

  if (hoursSinceUpdate <= 24) return 100;
  if (hoursSinceUpdate >= 168) return 0;

  return ((168 - hoursSinceUpdate) / (168 - 24)) * 100;
}

// --- Rating classification (Section 9.2) ---
export function getConfidenceLevel(score) {
  if (score >= 80) return "HIGH";
  if (score >= 75) return "MEDIUM_VERIFY";
  if (score >= 60) return "MEDIUM_RESTRICTED";
  return "LOW_HOLD";
}

export async function getProjectConfidence(projectId) {
  const project = await prisma.project.findUnique({
    where: { id: String(projectId) },
    include: { sprints: true },
  });

  if (!project) {
    throw new NotFoundError("Project not found");
  }

  // Dependency: Data Quality service
  const dataQuality = await getProjectDataQuality(projectId);

  // 1. Completeness (40%)
  const completeness = Number(dataQuality?.completeness ?? 0);

  // 2. Freshness (25%)
  const freshness = calculateFreshness(project.updatedAt);

  // 3. Consistency (20%) — 100 if no issues, 50 if any
  const consistency =
    dataQuality?.consistencyIssues?.length === 0 ? 100 : 50;

  // 4. Traceability (15%) — clientId +50, sprints +50
  let traceability = 0;
  if (project.clientId) traceability += 50;
  if (project.sprints.length > 0) traceability += 50;

  // Confidence = 0.40×Completeness + 0.25×Freshness
  //            + 0.20×Consistency + 0.15×Traceability
  const confidenceScore =
    0.40 * completeness +
    0.25 * freshness +
    0.20 * consistency +
    0.15 * traceability;

  const roundedScore = Math.round(confidenceScore * 100) / 100;
  const confidenceLevel = getConfidenceLevel(roundedScore);

  return {
    projectId,
    confidenceScore: roundedScore,
    confidenceLevel,
    checks: {
      completeness: { score: completeness, weight: 0.40 },
      freshness: { score: freshness, weight: 0.25 },
      consistency: { score: consistency, weight: 0.20 },
      traceability: { score: traceability, weight: 0.15 },
    },
  };
}