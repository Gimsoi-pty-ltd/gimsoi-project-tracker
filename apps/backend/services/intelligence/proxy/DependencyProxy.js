export function calculateDependencyProxy(
  tasks
) {
  const activeTasks =
    tasks.filter(
      (task) =>
        task.status !== "DONE" &&
        task.status !==
          "CANCELLED"
    );

  if (
    activeTasks.length === 0
  ) {
    return {
      dependencyHealth:
        null,
      dependencyRisk: null,
    };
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

  const bsp =
    Math.min(
      100,
      blockedTasks.reduce(
        (
          total,
          task
        ) => {
          switch (
            task.priority
          ) {
            case "HIGH":
              return (
                total + 15
              );

            case "MEDIUM":
              return (
                total + 8
              );

            default:
              return (
                total + 3
              );
          }
        },
        0
      )
    );

  const dependencyRisk =
    Math.min(
      100,
      (
        0.6 * btr
      ) +
      (
        0.4 * bsp
      )
    );

  return {
    dependencyRisk,

    dependencyHealth:
      100 -
      dependencyRisk,
  };
}