export function calculateHealthScore({
  scheduleHealth,
  milestoneHealth,
  dependencyHealth,
  resourceHealth,
}) {
  const score =
    scheduleHealth * 0.35 +
    milestoneHealth * 0.30 +
    dependencyHealth * 0.20 +
    resourceHealth * 0.15;

  return Number(score.toFixed(2));
}