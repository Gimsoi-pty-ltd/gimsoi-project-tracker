export function calculateMilestoneHealthProxy(
  phases = []
) {
  if (phases.length === 0) {
    return null;
  }

  const completed =
    phases.filter(
      (phase) =>
        phase.status ===
          "COMPLETED"
    ).length;

  return (
    completed /
    phases.length
  ) * 100;
}

export function calculateMilestoneRiskProxy(
  phases = []
) {
  const health =
    calculateMilestoneHealthProxy(
      phases
    );

  return health === null
    ? null
    : 100 - health;
}