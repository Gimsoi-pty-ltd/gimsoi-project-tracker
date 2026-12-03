import {  ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, } from "recharts";
import { Info } from "lucide-react";
import { useState } from "react";



// Sample data based on the Sprint 5 design reference.
// Intermediate values are visual approximations.
const deliveryPerformanceData = [
  { sprint: "Sprint 19", actual: 32, plan: 40 },
  { sprint: "Sprint 20", actual: 78, plan: 88 },
  { sprint: "Sprint 21", actual: 118, plan: 132 },
  { sprint: "Sprint 22", actual: 170, plan: 184 },
  { sprint: "Sprint 23", actual: 228, plan: 240 },
  { sprint: "Sprint 24", actual: 284, plan: 300 },
];

const TOTAL_TASKS = 320;

const DeliveryPerformance = () => {
  const completedTasks =
    deliveryPerformanceData[deliveryPerformanceData.length - 1].actual;
  const [showInfo, setShowInfo] = useState(false);
  return (
    <section className="flex h-full min-h-[260px] flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">

      {/* HEADER */}
<div className="flex flex-wrap items-start justify-between gap-4">
  <div>
    <div className="flex items-center gap-2">
      <h2 className="text-base font-semibold text-[#2563EB]">
        Delivery performance
      </h2>

      <button
        type="button"
        onClick={() => setShowInfo((prev) => !prev)}
        className="text-[#002D62] transition-colors hover:text-blue-500"
        aria-label="Show delivery performance information"
        aria-expanded={showInfo}
      >
        <Info size={17} />
      </button>
    </div>

    <p className="mt-1 text-xs text-gray-500">
      Cumulative tasks completed · last 6 sprints
    </p>
  </div>
      {/* INFORMATION PANEL */}
        {showInfo && (
          <div className="mt-3 rounded-lg border border-blue-100 bg-blue-50 p-3">
            <p className="text-xs leading-5 text-gray-600">
              This card tracks cumulative task completion across the last six
              sprints. It compares actual completed tasks against planned
              completion to help monitor delivery progress and identify
              performance gaps.
            </p>
          </div>
      )}

        {/* COMPLETED TASKS */}
        <div className="flex items-baseline gap-2">
          <span className="text-3xl font-bold text-[#002D62]">
            {completedTasks}
          </span>

          <span className="text-xs text-gray-500">
            / {TOTAL_TASKS} tasks
          </span>
        </div>
      </div>

      {/* CHART LEGEND */}
      <div className="mt-4 flex justify-end gap-6 text-xs text-gray-500">

        <div className="flex items-center gap-2">
          <span className="h-0.5 w-5 bg-blue-600" />
          Actual
        </div>

        <div className="flex items-center gap-2">
          <span className="w-5 border-t-2 border-dashed border-blue-300" />
          Plan
        </div>

      </div>

      {/* ACTUAL VS PLAN CHART */}
      <div
        className="mt-3 min-h-[180px] flex-1"
        role="img"
        aria-label="Actual versus planned cumulative task completion across Sprint 19 to Sprint 24"
      >
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={deliveryPerformanceData}
            margin={{
              top: 8,
              right: 16,
              left: -12,
              bottom: 0,
            }}
          >

            <defs>
              <linearGradient
                id="deliveryAreaGradient"
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor="#2563EB"
                  stopOpacity={0.12}
                />

                <stop
                  offset="100%"
                  stopColor="#2563EB"
                  stopOpacity={0.04}
                />
              </linearGradient>
            </defs>

            <CartesianGrid
              stroke="#DBE4F0"
              vertical={false}
            />

            <XAxis
              dataKey="sprint"
              tick={{
                fontSize: 10,
                fill: "#64748B",
              }}
              axisLine={{
                stroke: "#111827",
              }}
              tickLine={false}
              interval={0}
              dy={8}
            />

            <YAxis
              domain={[0, 300]}
              ticks={[0, 100, 200, 300]}
              tick={{
                fontSize: 10,
                fill: "#64748B",
              }}
              axisLine={false}
              tickLine={false}
            />

            <Tooltip
              contentStyle={{
                borderRadius: "8px",
                border: "1px solid #E2E8F0",
                fontSize: "12px",
              }}
              formatter={(value, name) => [
                `${value} tasks`,
                name === "actual" ? "Actual" : "Plan",
              ]}
            />

            {/* AREA UNDER ACTUAL PERFORMANCE */}
            <Area
              type="monotone"
              dataKey="actual"
              stroke="none"
              fill="url(#deliveryAreaGradient)"
              isAnimationActive={false}
            />

            {/* PLANNED PERFORMANCE */}
            <Line
              type="monotone"
              dataKey="plan"
              stroke="#93B4F4"
              strokeWidth={2}
              strokeDasharray="5 4"
              dot={false}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />

            {/* ACTUAL PERFORMANCE */}
            <Line
              type="monotone"
              dataKey="actual"
              stroke="#2563EB"
              strokeWidth={3}
              dot={{
                r: 3,
                fill: "#2563EB",
                strokeWidth: 0,
              }}
              activeDot={{
                r: 5,
                fill: "#2563EB",
              }}
              isAnimationActive={false}
            />

          </ComposedChart>
        </ResponsiveContainer>
      </div>

    </section>
  );
};

export default DeliveryPerformance;
