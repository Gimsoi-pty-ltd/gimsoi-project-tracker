export async function getProjectRiskScore(projectId) {
  return {
    projectId,
    score: null,
    level: "UNAVAILABLE",
    message:
      "Risk score unavailable required data not recorded.",
    factors: {
      predictedDelayRisk: null,
      milestoneRisk: null,
      resourceConstraintRisk: null,
      dependencyRisk: null,
      dataQualityRisk: null,
    },
  };
}