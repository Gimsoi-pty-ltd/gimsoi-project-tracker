export function calculateResourceHealthProxy(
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

  const assignments = {};

  activeTasks.forEach(
    (task) => {
      const resource =
        task.assigneeId ||
        "UNASSIGNED";

      assignments[
        resource
      ] =
        (
          assignments[
            resource
          ] || 0
        ) + 1;
    }
  );

  const workloads =
    Object.values(
      assignments
    );

  const maxWorkload =
    Math.max(...workloads);

  const averageWorkload =
    workloads.reduce(
      (sum, value) =>
        sum + value,
      0
    ) / workloads.length;

  const utilisation =
    averageWorkload === 0
      ? 0
      : (
          maxWorkload /
          averageWorkload
        ) * 100;

  let rcr = 0;

  if (utilisation <= 85) {
    rcr = 0;
  } else if (
    utilisation <= 100
  ) {
    rcr =
      (utilisation - 85) *
      2;
  } else if (
    utilisation <= 120
  ) {
    rcr =
      30 +
      (
        utilisation -
        100
      ) *
        2.5;
  } else {
    rcr = Math.min(
      100,
      80 +
        (
          utilisation -
          120
        )
    );
  }

  return Number(
    (
      100 - rcr
    ).toFixed(2)
  );
}

export function calculateResourceRiskProxy(
  tasks = []
) {
  const health =
    calculateResourceHealthProxy(
      tasks
    );

  if (health === null) {
    return null;
  }

  return Number(
    (100 - health).toFixed(2)
  );
}