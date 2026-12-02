import prisma from "../lib/prisma.js";

export const calculateProjectConfidence = async (projectId) => {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      tasks: true,
      sprints: true,
      client: true,
    },
  });

  if (!project) throw new Error("Project not found");

  const checks = [];
  let totalScore = 0;

  // --- CHECK 1: Completeness % (Weight: 40%) ---
  // We check 4 mandatory fields. Each is worth 25% of the completeness score.
  let populatedFields = 0;
  const requiredFields = [
    project.description, 
    project.startDate, 
    project.endDate, 
    project.clientId
  ];
  
  requiredFields.forEach(field => { if (field) populatedFields++; });
  
  const completenessPercentage = (populatedFields / requiredFields.length) * 100;
  const completenessScore = (completenessPercentage / 100) * 40; // Max 40 points

  checks.push({
    name: "Completeness",
    score: Number(completenessScore.toFixed(2)),
    maxScore: 40,
    status: completenessPercentage === 100 ? "PASS" : "WARNING",
    message: completenessPercentage === 100 
      ? "All required project details are filled." 
      : `Missing ${requiredFields.length - populatedFields} required field(s).`
  });
  totalScore += completenessScore;

  // --- CHECK 2: Freshness % (Weight: 25%) ---
  // ≤ 24h = 100%, decaying linearly to 0% at ≥ 168h (7 days).
  const hoursSinceUpdate = (new Date() - new Date(project.updatedAt)) / (1000 * 60 * 60);
  
  let freshnessPercentage = 0;
  if (hoursSinceUpdate <= 24) {
    freshnessPercentage = 100;
  } else if (hoursSinceUpdate >= 168) {
    freshnessPercentage = 0;
  } else {
    // Linear decay between 24h and 168h
    freshnessPercentage = 100 - ((hoursSinceUpdate - 24) / (168 - 24)) * 100;
  }
  
  const freshnessScore = (freshnessPercentage / 100) * 25; // Max 25 points

  checks.push({
    name: "Freshness",
    score: Number(freshnessScore.toFixed(2)),
    maxScore: 25,
    status: freshnessPercentage >= 80 ? "PASS" : "WARNING",
    message: `Data is ${hoursSinceUpdate.toFixed(1)} hours old.`
  });
  totalScore += freshnessScore;

  // --- CHECK 3: Consistency % (Weight: 20%) ---
  // Cross-field integrity checks: Valid dates, tasks exist and are assigned.
  let consistencyPercentage = 0;
  
  // Rule A: Start Date must be before End Date (50% of this check)
  if (project.startDate && project.endDate && project.startDate <= project.endDate) {
    consistencyPercentage += 50;
  }

  // Rule B: Tasks exist and at least 50% are assigned (50% of this check)
  if (project.tasks.length > 0) {
    const assignedTasks = project.tasks.filter(t => t.assigneeId !== null).length;
    if (assignedTasks / project.tasks.length >= 0.5) {
      consistencyPercentage += 50;
    }
  }

  const consistencyScore = (consistencyPercentage / 100) * 20; // Max 20 points

  checks.push({
    name: "Consistency",
    score: Number(consistencyScore.toFixed(2)),
    maxScore: 20,
    status: consistencyPercentage === 100 ? "PASS" : "WARNING",
    message: consistencyPercentage === 100 
      ? "Dates are valid and tasks are assigned." 
      : "Inconsistent dates or unassigned tasks detected."
  });
  totalScore += consistencyScore;

  // --- CHECK 4: Traceability % (Weight: 15%) ---
  // Percentage of data points linked to verified DB keys.
  let traceabilityPercentage = 0;
  if (project.clientId) traceabilityPercentage += 50; // Linked to client
  if (project.sprints.length > 0) traceabilityPercentage += 50; // Linked to sprints

  const traceabilityScore = (traceabilityPercentage / 100) * 15; // Max 15 points

  checks.push({
    name: "Traceability",
    score: Number(traceabilityScore.toFixed(2)),
    maxScore: 15,
    status: traceabilityPercentage === 100 ? "PASS" : "WARNING",
    message: traceabilityPercentage === 100 
      ? "Fully linked to client and sprints." 
      : "Missing client or sprint links."
  });
  totalScore += traceabilityScore;

  // --- RATING CLASSIFICATION (GM-AI-001 Section 9.2) ---
  let rating = "Low (Hold)";
  if (totalScore >= 80) rating = "High Confidence";
  else if (totalScore >= 75) rating = "Medium (Verify)";
  else if (totalScore >= 60) rating = "Medium (Restricted)";

  return {
    projectId: project.id,
    projectName: project.name,
    confidenceScore: Number(totalScore.toFixed(2)),
    rating: rating,
    checks: checks,
  };
};