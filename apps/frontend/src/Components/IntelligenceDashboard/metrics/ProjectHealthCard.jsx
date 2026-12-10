import { useState } from "react";
import { Activity , Info } from "lucide-react";

   const getStatusConfig = (val) => {
    if (val >= 80) {
    return {
      label: "Healthy",
      stroke: "#168058",
      pillBg: "#e8f5ef",
      pillText: "#168058",
      dotColor: "#168058",
    };
   }
   if (val >= 60) {
    return {
      label: "Needs Attention",
      stroke: "#d97706",
      pillBg: "#fef3c7",
      pillText: "#b45309",
      dotColor: "#d97706",
    };
   }
    return {
    label: "Critical",
    stroke: "#dc2626",
    pillBg: "#fee2e2",
    pillText: "#b91c1c",
    dotColor: "#dc2626",
   };
 };

     const ProjectHealthCard = ({
     score = null,
     previousSprintScore = null,
     breakdown = [],
     }) => {
     const [showInfo, setShowInfo] = useState(false);
     const hasData = score !== null && score !== undefined;
     const clampedScore = hasData ? Math.max(0, Math.min(100, score)) : 0;
     const status = getStatusConfig(clampedScore);
     const hasBreakdown = Array.isArray(breakdown) && breakdown.length > 0;

  return (
    <article className="flex h-full flex-col rounded-2xl border border-gray-200 bg-white p-6 shadow-sm transition-all duration-200 hover:shadow-md">
      {/*CARD HEADER */}
      <div className="relative z-20 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-medium text-gray-500">
              Project Health
            </p>
          <button
              type="button"
              onClick={(e) => {
               e.stopPropagation();
               setShowInfo((prev) => !prev);
           }}
              aria-label="About Project Health"
              className="relative z-30 inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full p-0.5 text-gray-500 transition-colors hover:text-[#002D62] focus:outline-none"
            >
           <Info size={15} />
            </button>
          </div>

          {showInfo && (
     <div
      role="tooltip"
      onClick={(e) => e.stopPropagation()}
      className="fixed top-28 left-4 z-50 w-72 rounded-xl border border-gray-200 bg-white p-4 text-left shadow-xl sm:absolute sm:top-8 sm:left-0"
    >
    <div className="flex items-start justify-between gap-2">
      <p className="text-sm font-bold text-[#002D62]">
        About Project Health
      </p>
      <button
        type="button"
        onClick={() => setShowInfo(false)}
        aria-label="Close info"
        className="cursor-pointer text-xs font-semibold text-gray-400 hover:text-gray-700"
      >
        ✕
      </button>
    </div>

     <p className="mt-2 text-xs leading-relaxed text-gray-600">
         Project Health gives a quick overview of how smoothly a project is
         progressing across delivery, stability, and execution on a 0–100
         scale (80–100 Healthy, 60–79 Needs Attention, 0–59 Critical).
         </p>

          <p className="mt-3 text-xs leading-relaxed text-gray-600">
          <span className="font-semibold text-gray-700">Why it matters:</span>{" "}
          It helps teams spot potential slowdowns early and take proactive
          action so projects stay on track without last-minute surprises.
         </p>
         </div>
          )}
        </div>
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#002D62]">
          <Activity size={20} strokeWidth={2.2} />
        </div>
      </div>

        {/* Body */}
      <div className="mt-6 space-y-5">
        <p className="text-sm text-gray-500">
          {hasData
            ? `Current sprint health is ${status.label.toLowerCase()}.`
            : "Project health information is currently unavailable."}
        </p>

         {/* Summary & gauge / unavailable block */}
          <div className="mt-5 rounded-lg bg-gray-50 p-4">
         <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-gray-500">
         Project health score
          </span>

      {hasData ? (
        <span
          className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold"
          style={{ backgroundColor: status.pillBg, color: status.pillText }}
         >
            <span>{clampedScore}%</span>
            <span>• {status.label}</span>
             </span>
            ) : (
              <span className="text-xs font-semibold text-gray-500">
              Not available
          </span>
          )}
       </div>

          {hasData ? (
            /* / RENDER YOUR SVG HERE WHEN API DATA IS CONNECTED */
            <div className="mt-4 flex justify-center">
              <div className="w-full max-w-[220px]">
                <svg
                  viewBox="0 0 260 132"
                  className="h-auto w-full font-sans"
                  aria-label={`Health score ${clampedScore}% - ${status.label}`}
                >
                  <path
                    d="M 34 106 A 96 96 0 0 1 226 106"
                    fill="none"
                    stroke="#e8eff9"
                    strokeWidth="18"
                    strokeLinecap="round"
                  />
                  {clampedScore > 0 && (
                    <path
                      d="M 34 106 A 96 96 0 0 1 226 106"
                      fill="none"
                      stroke={status.stroke}
                      strokeWidth="18"
                      strokeLinecap="round"
                      strokeDasharray={Math.PI * 96}
                      strokeDashoffset={Math.PI * 96 * (1 - clampedScore / 100)}
                      className="transition-all duration-500"
                    />
                  )}
                  <text
                    x="130"
                    y="94"
                    textAnchor="middle"
                    className="fill-[#002D62] text-[34px] font-extrabold tracking-tight"
                  >
                    {clampedScore}%
                  </text>
                  <text
                    x="34"
                    y="126"
                    textAnchor="middle"
                    className="fill-gray-500 text-xs font-medium"
                  >
                    0
                  </text>
                  <text
                    x="226"
                    y="126"
                    textAnchor="middle"
                    className="fill-gray-500 text-xs font-medium"
                  >
                    100
                  </text>
                </svg>
              </div>
            </div>
          ) : (
            /* Placeholder bar when no API data is connected */
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-gray-200" />
          )}

          {typeof previousSprintScore === "number" && (
            <p className="mt-3 text-xs text-gray-500">
              Previous sprint:{" "}
              <span className="font-semibold text-gray-700">
                {previousSprintScore}%
              </span>
            </p>
          )}
        </div>

        {/* Optional breakdown rows — only rendered when backend data is passed */}
        {hasBreakdown && (
          <div className="space-y-2 border-t border-gray-100 pt-3 text-xs">
            {breakdown.map((item) => (
              <div
                key={item.label}
                className="flex items-center justify-between text-gray-600"
              >
                <span>{item.label}</span>
                <span className="font-semibold text-[#002D62]">
                  {item.value}%
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>

      
  );
};

export default ProjectHealthCard;
