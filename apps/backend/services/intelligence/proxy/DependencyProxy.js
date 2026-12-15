export function calculateDependencyHealthProxy(
  tasks = []
) {
  const activeTasks =
    tasks.filter(
      (task) =>
        task.status !== "DONE" &&
        task.status !==
          "CANCELLED"
    );

  if (!activeTasks.length) {
    return null;
  }

  const blockedTasks =
    activeTasks.filter(
      (task) =>
        task.status ===
          "BLOCKED" ||
        task.isBlocked === true
    );

  const blockedTaskRate =
    (
      blockedTasks.length /
      activeTasks.length
    ) * 100;

  const dependencyRisk =
    Math.min(
      100,
      blockedTaskRate
    );

  const dependencyHealth =
    100 - dependencyRisk;

  return Number(
    dependencyHealth.toFixed(2)
  );
}

export function calculateDependencyRiskProxy(
  tasks = []
) {
  const health =
    calculateDependencyHealthProxy(
      tasks
    );

  if (health === null) {
    return null;
  }

  return Number(
    (100 - health).toFixed(2)
  );
}