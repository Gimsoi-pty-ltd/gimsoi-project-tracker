import prisma from "../lib/prisma.js";
import { getProjectDataQuality } from "./dataQuality.service.js"; // Fixed import path
import { NotFoundError } from "../utils/errors.js";

// Helper function for Freshness (Section 9.1)
function calculateFreshness(lastUpdated) {
  const hours = (Date.now() - new Date(lastUpdated)) / (1000 * 60 * 60);
  
  if (hours <= 24) return 100;
  if (hours >= 168) return 0;
  
  return ((168 - hours) / (168 - 24)) * 100;
}

// Helper function for Rating Classification (Section 9.2)
function getConfidenceLevel(score) {
  if (score >= 80) return "HIGH";
  if (score >= 75) return "MEDIUM_VERIFY";
  if (score >= 60) return "MEDIUM_RESTRICTED";
  return "LOW_HOLD";
}

export const calculateProjectConfidence = async (projectId) => {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      tasks: true,
      sprints: true,
    },
  });

  if (!project) throw new NotFoundError("Project not found");

  const checks = [];

  // --- CHECK 1: Completeness % (Weight: 40%) ---
  const qualityData = await getProjectDataQuality(projectId);
  const completenessPercentage = qualityData.qualityScore; 
  const completenessScore = (completenessPercentage / 100) * 40;

  checks.push({
    name: "Completeness",
    score: Number(completenessScore.toFixed(2)),
    maxScore: 40,
    status: completenessPercentage === 100 ? "PASS" : "WARNING",
    message: completenessPercentage === 100 
      ? "All required project details are filled." 
      : `Missing ${qualityData.missingFieldCount} required field(s).`
  });

  // --- CHECK 2: Freshness % (Weight: 25%) ---
  const freshnessPercentage = calculateFreshness(project.updatedAt);
  const freshnessScore = (freshnessPercentage / 100) * 25;
  const hoursSinceUpdate = (new Date() - new Date(project.updatedAt)) / (1000 * 60 * 60);

  checks.push({
    name: "Freshness",
    score: Number(freshnessScore.toFixed(2)),
    maxScore: 25,
    status: freshnessPercentage >= 80 ? "PASS" : "WARNING",
    message: `Data is ${hoursSinceUpdate.toFixed(1)} hours old.`
  });

  // --- CHECK 3: Consistency % (Weight: 20%) ---
  let consistencyPercentage = 0;
  if (project.startDate && project.endDate && project.startDate <= project.endDate) {
    consistencyPercentage += 50;
  }
  if (project.tasks.length > 0) {
    const assignedTasks = project.tasks.filter(t => t.assigneeId !== null).length;
    if (assignedTasks / project.tasks.length >= 0.5) {
      consistencyPercentage += 50;
    }
  }

  const consistencyScore = (consistencyPercentage / 100) * 20;
  checks.push({
    name: "Consistency",
    score: Number(consistencyScore.toFixed(2)),
    maxScore: 20,
    status: consistencyPercentage === 100 ? "PASS" : "WARNING",
    message: consistencyPercentage === 100 
      ? "Dates are valid and tasks are assigned." 
      : "Inconsistent dates or unassigned tasks detected."
  });

  // --- CHECK 4: Traceability % (Weight: 15%) ---
  let traceabilityPercentage = 0;
  if (project.clientId) traceabilityPercentage += 50; 
  if (project.sprints.length > 0) traceabilityPercentage += 50; 

  const traceabilityScore = (traceabilityPercentage / 100) * 15;
  checks.push({
    name: "Traceability",
    score: Number(traceabilityScore.toFixed(2)),
    maxScore: 15,
    status: traceabilityPercentage === 100 ? "PASS" : "WARNING",
    message: traceabilityPercentage === 100 
      ? "Fully linked to client and sprints." 
      : "Missing client or sprint links."
  });

  // --- TOTAL & RATING ---
  const totalScore = completenessScore + freshnessScore + consistencyScore + traceabilityScore;
  const rating = getConfidenceLevel(totalScore);

  return {
    projectId: project.id,
    projectName: project.name,
    confidenceScore: Number(totalScore.toFixed(2)),
    rating: rating,
    checks: checks,
  };
};