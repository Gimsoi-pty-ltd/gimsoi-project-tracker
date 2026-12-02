export function calculateDelayRisk({
  timelineConsumption,
  openCriticalTasks,
  milestoneSlippage,
  resourceConstraints,
}) {
  const score =
    timelineConsumption * 0.4 +
    openCriticalTasks * 0.3 +
    milestoneSlippage * 0.2 +
    resourceConstraints * 0.1;

  return Number(score.toFixed(2));
}