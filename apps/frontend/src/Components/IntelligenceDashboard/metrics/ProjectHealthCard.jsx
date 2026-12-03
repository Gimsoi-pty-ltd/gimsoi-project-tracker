import { useState } from "react";
import { Activity, Clock3 , Info } from "lucide-react";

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
  score = 100,
  previousSprintScore = null,
  breakdown = null,
}) => {
  const [showInfo, setShowInfo] = useState(false);
  const clampedScore = Math.max(0, Math.min(100, score));
  const status = getStatusConfig(clampedScore);

  const radius = 110;
  const strokeWidth = 22;
  const cx = 150;
  const cy = 135;
  const startX = cx - radius;
  const endX = cx + radius;
  const arcPath = `M ${startX} ${cy} A ${radius} ${radius} 0 0 1 ${endX} ${cy}`;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - clampedScore / 100);

  return (
    <article className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:shadow-md">
      {/*CARD HEADER */}
      <div className="relative z-20 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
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

          <h3 className="mt-2 text-2xl font-bold text-[#002D62]">
            Awaiting data
          </h3>
        </div>

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-[#002D62]">
          <Activity size={22} />
        </div>
      </div>
      
     {/* AWAITING BACKEND DATA PILL */}
     <div className="mt-4 flex justify-center">
      <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
      <Clock3 size={14} />
      <span>Awaiting backend data</span>
    </span>
   </div>
     {/*GAUGE, HEALTH STATUS & PREVIOUS SPRINT COMPARISON */}
     <div className="mt-2 flex w-full flex-col items-center">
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
  
        {/* Health Status Pill */}
        <div
          className="mt-1 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold"
          style={{ backgroundColor: status.pillBg, color: status.pillText }}
        >
          <span
            className="inline-block h-2 w-2 rounded-full"
            style={{ backgroundColor: status.dotColor }}
          />
          <span>{status.label}</span>
        </div>
        {/* PREVIOUS SPRINT COMPARISON (AWAITING API) */}
        <div className="mt-3 w-full border-t border-gray-100 pt-3 text-center text-xs text-gray-500">
          <span className="font-medium">Previous Sprint:</span>{" "}
          <span className="font-semibold text-gray-400">
            {previousSprintScore !== null ? `${previousSprintScore}%` : "Awaiting API"}
          </span>
        </div>

        {/* SCORE BREAKDOWN (AWAITING API) */}
        <div className="mt-3 w-full rounded-lg border border-gray-100 bg-gray-50/70 p-3 text-left">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#002D62]">
              Score Breakdown
            </p>
            <span className="text-[11px] font-medium text-gray-400">
              Awaiting API
            </span>
          </div>

          {Array.isArray(breakdown) && breakdown.length > 0 ? (
            <div className="mt-2 space-y-1.5 text-xs text-gray-600">
              {breakdown.map((item) => (
                <div key={item.label} className="flex items-center justify-between">
                  <span>{item.label}</span>
                  <span className="font-semibold text-[#002D62]">
                    {item.value}%
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-1.5 text-xs text-gray-400">
              Breakdown metrics will appear once connected.
            </p>
          )}

          {/* STATUS BANDS LEGEND */}
        <div className="mt-3 w-full rounded-lg border border-gray-100 bg-gray-50/70 p-3 text-left">
          <p className="text-xs font-semibold text-[#002D62]">
            Status Bands
          </p>

          <div className="mt-2 space-y-1.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-medium text-gray-700">
                <span className="h-2.5 w-2.5 rounded-full bg-[#168058]" />
                <span>Healthy </span>
              </span>
              <span className="font-semibold text-[#168058]">80–100</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-medium text-gray-700">
                <span className="h-2.5 w-2.5 rounded-full bg-[#d97706]" />
                <span>Needs Attention </span>
              </span>
              <span className="font-semibold text-[#b45309]">60–79</span>
            </div>

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 font-medium text-gray-700">
                <span className="h-2.5 w-2.5 rounded-full bg-[#dc2626]" />
                <span>Critical </span>
              </span>
              <span className="font-semibold text-[#b91c1c]">0–59</span>
            </div>
          </div>
        </div>
        </div>
      </div>
    </article>

      
  );
};

export default ProjectHealthCard;
