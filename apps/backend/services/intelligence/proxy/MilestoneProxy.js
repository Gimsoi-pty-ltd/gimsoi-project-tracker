export function calculateMilestoneProxy(
  tasks,
  phaseName
) {
  const phaseTasks =
    tasks.filter(
      (task) =>
        task.phase === phaseName
    );

  if (
    phaseTasks.length === 0
  ) {
    return {
      milestoneHealth: null,
      milestoneRisk: null,
    };
  }

  const completed =
    phaseTasks.filter(
      (task) =>
        task.status === "DONE"
    ).length;

  const milestoneHealth =
    (
      completed /
      phaseTasks.length
    ) * 100;

  const milestoneRisk =
    100 - milestoneHealth;

  return {
    milestoneHealth,
    milestoneRisk,
  };
}