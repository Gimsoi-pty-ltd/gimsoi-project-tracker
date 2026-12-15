export function calculateDependencyHealthProxy(
  tasks = []
) {
  const activeTasks =
    tasks.filter(
      (task) =>
        task.status !==
          "DONE" &&
        task.status !==
          "CANCELLED"
    );

  if (
    activeTasks.length === 0
  ) {
    return null;
  }

  const blockedTasks =
    activeTasks.filter(
      (task) =>
        task.status ===
          "BLOCKED"
    );

  const btr =
    (
      blockedTasks.length /
      activeTasks.length
    ) * 100;

  const dependencyRisk =
    Math.min(
      100,
      0.6 * btr
    );

  return (
    100 -
    dependencyRisk
  );
}

export function calculateDependencyRiskProxy(
  tasks = []
) {
  const health =
    calculateDependencyHealthProxy(
      tasks
    );

  return health === null
    ? null
    : 100 - health;
}