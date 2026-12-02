export function calculateRiskScore({
  predictedDelayRisk,
  milestoneRisk,
  resourceConstraintRisk,
  dependencyRisk,
  dataQualityRisk,
}) {
  const score =
    predictedDelayRisk * 0.30 +
    milestoneRisk * 0.25 +
    resourceConstraintRisk * 0.20 +
    dependencyRisk * 0.15 +
    dataQualityRisk * 0.10;

  return Number(score.toFixed(2));
}