export function calculateMilestoneHealthProxy(
  phases = []
) {
  if (!phases.length) {
    return null;
  }

  const phaseScores = phases.map(
    (phase) => {
      const tasks =
        phase.tasks || [];

      if (!tasks.length) {
        return 0;
      }

      const completed =
        tasks.filter(
          (task) =>
            task.status === "DONE"
        ).length;

      return (
        completed /
        tasks.length
      ) * 100;
    }
  );

  const average =
    phaseScores.reduce(
      (sum, score) =>
        sum + score,
      0
    ) / phaseScores.length;

  return Number(
    average.toFixed(2)
  );
}

export function calculateMilestoneRiskProxy(
  phases = []
) {
  const health =
    calculateMilestoneHealthProxy(
      phases
    );

  if (health === null) {
    return null;
  }

  return Number(
    (100 - health).toFixed(2)
  );
}