import { Users, CalendarDays, AlertTriangle, Info,  Lightbulb, ArrowRight, } from "lucide-react";
import { generateResourceForecast } from "../../../../src/utils/resourceForecast.js";

const ResourceConstraintForecast = () => {
  const forecast = generateResourceForecast();

  const getStatusStyles = (status) => {
    switch (status) {
      case "Overloaded":
        return {
          text: "text-red-600",
          bar: "bg-red-500",
          label: "bg-red-50 text-red-600",
        };

      case "Available":
        return {
          text: "text-blue-600",
          bar: "bg-blue-500",
          label: "bg-blue-50 text-blue-600",
        };

      case "Near Capacity":
        return {
          text: "text-orange-600",
          bar: "bg-orange-500",
          label: "bg-orange-50 text-orange-600",
        };

      default:
        return {
          text: "text-amber-600",
          bar: "bg-amber-500",
          label: "bg-amber-50 text-amber-600",
        };
    }
  };

  const riskLevel =
    forecast.resourcesAtRisk > 0 ? "Medium Risk" : "Low Risk";

  return (
    <div className="bg-white border border-gray-200 rounded-xl shadow-sm p-5 h-[480px] flex flex-col overflow-hidden">

      {/* CARD HEADER */}
      <div className="flex items-center justify-between gap-2 mb-4">

        <div className="flex items-center gap-2 min-w-0">
          <Users size={21} className="text-blue-600 shrink-0" />

          <h3 className="text-base font-semibold text-blue-700 truncate">
            Resource Constraint Forecast
          </h3>

          <Info
            size={17}
            className="text-gray-500 shrink-0 cursor-help"
            title="Monitors employee workloads, identifies potential resource constraints and recommends task redistribution."
          />
        </div>

        <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-full whitespace-nowrap">
          {riskLevel}
        </span>

      </div>

      {/* FORECAST SUMMARY */}
      <div className="grid grid-cols-3 gap-3 pb-4 border-b border-gray-100">

        {/* NEXT SPRINT */}
        <div className="flex items-center gap-2">
          <CalendarDays size={21} className="text-blue-600 shrink-0" />

          <div>
            <p className="text-xs text-gray-500">
              Forecast
            </p>
            <p className="text-sm font-semibold text-gray-800">
              {forecast.forecastPeriod}
            </p>
          </div>
        </div>

        {/* TEAM UTILISATION */}
        <div className="flex items-center gap-2 border-l border-gray-200 pl-3">

          <div>
            <p className="text-xs text-gray-500 whitespace-nowrap">
              Team Utilisation
            </p>

            <p className="text-xl font-bold text-gray-900">
              {forecast.teamUtilisation}%
            </p>
          </div>

        </div>

        {/* RESOURCES AT RISK */}
        <div className="flex items-center gap-2 border-l border-gray-200 pl-3">

          <AlertTriangle
            size={20}
            className="text-red-500 shrink-0"
          />

          <div>
            <p className="text-xs text-gray-500 whitespace-nowrap">
              Resources at Risk
            </p>

            <p className="text-xl font-bold text-gray-900">
              {forecast.resourcesAtRisk}
            </p>
          </div>

        </div>

      </div>

      {/* EMPLOYEE WORKLOAD DISTRIBUTION */}
      <div className="flex-1 pt-4 min-h-0">

        <h4 className="text-sm font-semibold text-gray-800 mb-3">
          Employee Workload Distribution
        </h4>

        <div className="space-y-3">

          {forecast.employees.map((employee) => {
            const styles = getStatusStyles(employee.status);

            return (
              <div key={employee.id}>

                <div className="flex items-center justify-between gap-2 mb-1.5">

                  <div className="flex items-center gap-2 min-w-0">

                    <span className="text-sm font-medium text-gray-800 whitespace-nowrap">
                      {employee.name}
                    </span>

                    <span className={`text-xs font-medium ${styles.text} truncate`}>
                      {employee.status}
                    </span>

                  </div>

                  <span className={`text-sm font-bold ${styles.text} shrink-0`}>
                    {employee.utilisation}%
                  </span>

                </div>

                {/* WORKLOAD PROGRESS BAR */}
                <div className="w-full h-2.5 bg-gray-100 rounded-full overflow-hidden">

                  <div
                    className={`h-full rounded-full transition-all duration-500 ${styles.bar}`}
                    style={{
                      width: `${Math.min(employee.utilisation, 100)}%`,
                    }}
                  />

                </div>

              </div>
            );
          })}

        </div>

      </div>

      {/* SYSTEM RECOMMENDATION */}
      <div className="mt-3 bg-blue-50 border border-blue-100 rounded-lg p-3">

        <div className="flex items-center gap-2 mb-1.5">

          <Lightbulb size={18} className="text-blue-600 shrink-0" />

          <h4 className="text-sm font-semibold text-blue-800">
            System Recommendation
          </h4>

        </div>

        {forecast.recommendations.length > 0 ? (

          <div className="space-y-2">

            <p className="text-xs text-gray-700">
              Consider redistributing suitable tasks from overloaded employees.
            </p>

            {forecast.recommendations.slice(0, 2).map((recommendation) => (

              <div
                key={recommendation.taskId}
                className="flex items-center justify-between gap-2 text-xs"
              >

                <span className="text-gray-700 truncate">
                  {recommendation.taskTitle}
                </span>

                <div className="flex items-center gap-1 shrink-0 font-semibold text-blue-700">

                  {recommendation.from}

                  <ArrowRight size={13} />

                  {recommendation.to}

                </div>

              </div>

            ))}

          </div>

        ) : (

          <p className="text-xs text-gray-700">
            No suitable task redistribution is currently required.
          </p>

        )}

      </div>

      {/* FOOTER */}
      <p className="text-[10px] text-gray-400 mt-2 text-center">
        Rule-based forecast · Illustrative sample data
      </p>

    </div>
  );
};

export default ResourceConstraintForecast;
