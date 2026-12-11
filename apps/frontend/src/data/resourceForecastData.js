// Sample data for Resource Constraint Forecast
// This data will later be replaced by backend API data.

export const resourceForecastData = {
  forecastPeriod: "Next Sprint",

  employees: [
    {
      id: 1,
      name: "Employee A",
      capacityHours: 40,
      skills: ["React", "JavaScript", "Tailwind", "API Testing"],
      tasks: [
        {
          id: 101,
          title: "Frontend Dashboard Refinements",
          hours: 8,
          skills: ["React", "Tailwind"],
          transferable: true,
        },
        {
          id: 102,
          title: "API Integration Testing",
          hours: 6,
          skills: ["JavaScript", "API Testing"],
          transferable: true,
        },
        {
          id: 103,
          title: "Other Project Tasks",
          hours: 34,
          skills: ["React"],
          transferable: false,
        },
      ],
    },

    {
      id: 2,
      name: "Employee B",
      capacityHours: 40,
      skills: ["React", "JavaScript", "Tailwind", "API Testing"],
      tasks: [
        {
          id: 201,
          title: "Frontend Development",
          hours: 18,
          skills: ["React"],
          transferable: false,
        },
      ],
    },

    {
      id: 3,
      name: "Employee C",
      capacityHours: 40,
      skills: ["React", "UI Design", "Testing"],
      tasks: [
        {
          id: 301,
          title: "UI Development",
          hours: 30,
          skills: ["React", "UI Design"],
          transferable: false,
        },
      ],
    },
  ],
};
