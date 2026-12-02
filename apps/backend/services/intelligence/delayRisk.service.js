export async function getProjectDelayRisk(projectId) {
  return {
    projectId,
    score: null,
    category: "UNAVAILABLE",
    message:
      "Prediction unavailable required data not recorded.",
    indicators: {
      timelineConsumption: null,
      openCriticalTasks: null,
      milestoneSlippage: null,
      resourceConstraints: null,
    },
  };
}