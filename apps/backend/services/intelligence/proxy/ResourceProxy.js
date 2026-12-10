export function calculateResourceProxy(
  tasks
) {
  const byResource =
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
        task.assignedResource;

      byResource[
        resource
      ] =
        (
          byResource[
            resource
          ] || 0
        ) + 1;
    }
  );

  const workloads =
    Object.values(
      byResource
    );

  if (
    workloads.length === 0
  ) {
    return {
      resourceHealth:
        null,
      resourceConstraintRisk:
        null,
    };
  }

  const maxWorkload =
    Math.max(
      ...workloads
    );

  const capacity = 10;

  const utilization =
    (
      maxWorkload /
      capacity
    ) * 100;

  let rcr = 0;

  if (
    utilization <= 85
  ) {
    rcr = 0;
  } else if (
    utilization <= 100
  ) {
    rcr =
      (
        utilization -
        85
      ) * 2;
  } else if (
    utilization <= 120
  ) {
    rcr =
      30 +
      (
        (
          utilization -
          100
        ) * 2.5
      );
  } else {
    rcr =
      Math.min(
        100,
        80 +
        (
          utilization -
          120
        )
      );
  }

  return {
    resourceConstraintRisk:
      rcr,

    resourceHealth:
      100 - rcr,
  };
}