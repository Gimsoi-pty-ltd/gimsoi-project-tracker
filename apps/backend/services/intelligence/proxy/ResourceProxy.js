export function calculateResourceHealthProxy(
  tasks = []
) {
  const assignments =
    {};

  tasks.forEach(
    (task) => {
      if (
        task.status ===
          "DONE"
      ) {
        return;
      }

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

  const maxWorkload =
    Math.max(
      0,
      ...Object.values(
        assignments
      )
    );

  //
  // Sprint 5 proxy only.
  //
  const capacity = 10;

  const utilisation =
    (
      maxWorkload /
      capacity
    ) * 100;

  let rcr = 0;

  if (
    utilisation <= 85
  ) {
    rcr = 0;
  } else if (
    utilisation <= 100
  ) {
    rcr =
      (
        utilisation -
        85
      ) * 2;
  } else if (
    utilisation <= 120
  ) {
    rcr =
      30 +
      (
        (
          utilisation -
          100
        ) * 2.5
      );
  } else {
    rcr =
      Math.min(
        100,
        80 +
        (
          utilisation -
          120
        )
      );
  }

  return 100 - rcr;
}

export function calculateResourceRiskProxy(
  tasks = []
) {
  const health =
    calculateResourceHealthProxy(
      tasks
    );

  return health === null
    ? null
    : 100 - health;
}