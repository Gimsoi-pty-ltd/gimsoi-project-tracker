
import { resourceForecastData } from "../data/resourceForecastData";

// Workload thresholds
const OVERLOADED_THRESHOLD = 100;
const CAPACITY_WARNING_THRESHOLD = 80;

// Calculate individual employee workload
export const calculateEmployeeWorkload = (employee) => {
  const assignedHours = employee.tasks.reduce(
    (total, task) => total + task.hours,
    0
  );

  const utilisation = employee.capacityHours > 0
    ? Math.round((assignedHours / employee.capacityHours) * 100)
    : 0;

  let status = "Available";

  if (utilisation > OVERLOADED_THRESHOLD) {
    status = "Overloaded";
  } else if (utilisation >= CAPACITY_WARNING_THRESHOLD) {
    status = "Near Capacity";
  } else if (utilisation >= 60) {
    status = "Moderate";
  }

  return {
    ...employee,
    assignedHours,
    utilisation,
    remainingHours: employee.capacityHours - assignedHours,
    status,
  };
};

// Calculate overall team utilisation
export const calculateTeamUtilisation = (employees) => {
  const totalCapacity = employees.reduce(
    (total, employee) => total + employee.capacityHours,
    0
  );

  const totalAssigned = employees.reduce(
    (total, employee) =>
      total +
      employee.tasks.reduce(
        (hours, task) => hours + task.hours,
        0
      ),
    0
  );

  return totalCapacity > 0
    ? Math.round((totalAssigned / totalCapacity) * 100)
    : 0;
};

// Identify employees exceeding their capacity
export const identifyResourcesAtRisk = (employees) => {
  return employees.filter(
    (employee) => employee.utilisation > OVERLOADED_THRESHOLD
  );
};

// Check whether an employee has the required skills
const hasRequiredSkills = (employee, requiredSkills) => {
  return requiredSkills.every((skill) =>
    employee.skills.includes(skill)
  );
};

// Generate workload redistribution recommendations
export const generateRecommendations = (employees) => {
  const recommendations = [];

  const overloadedEmployees = employees.filter(
    (employee) => employee.utilisation > OVERLOADED_THRESHOLD
  );

  const availableEmployees = employees
    .filter(
      (employee) =>
        employee.utilisation < CAPACITY_WARNING_THRESHOLD &&
        employee.remainingHours > 0
    )
    .map((employee) => ({ ...employee }));

  overloadedEmployees.forEach((overloadedEmployee) => {
    overloadedEmployee.tasks
      .filter((task) => task.transferable)
      .forEach((task) => {
        const suitableEmployee = availableEmployees.find(
          (employee) =>
            employee.remainingHours >= task.hours &&
            hasRequiredSkills(employee, task.skills)
        );

        if (suitableEmployee) {
          recommendations.push({
            taskId: task.id,
            taskTitle: task.title,
            hours: task.hours,
            from: overloadedEmployee.name,
            to: suitableEmployee.name,
            reason: `${suitableEmployee.name} has the required skills and available capacity.`,
          });

          // Update available capacity to prevent over-allocation
          suitableEmployee.remainingHours -= task.hours;
          suitableEmployee.utilisation = Math.round(
            ((suitableEmployee.capacityHours -
              suitableEmployee.remainingHours) /
              suitableEmployee.capacityHours) * 100
          );
        }
      });
  });

  return recommendations;
};

// Generate complete forecast
export const generateResourceForecast = (
  data = resourceForecastData
) => {
  const employees = data.employees.map(
    calculateEmployeeWorkload
  );

  const teamUtilisation = calculateTeamUtilisation(
    data.employees
  );

  const resourcesAtRisk = identifyResourcesAtRisk(employees);

  const recommendations = generateRecommendations(employees);

  return {
    forecastPeriod: data.forecastPeriod,
    teamUtilisation,
    resourcesAtRisk: resourcesAtRisk.length,
    employees,
    recommendations,
  };
};
