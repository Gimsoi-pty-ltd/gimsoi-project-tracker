import React, { useState } from "react";

const SPRINTS = [
  {
    label: "Sprint 1",
    score: 100,
    previousLabel: "Baseline",
    previousScore: 100,
    deltaText: "0%",
  },
  {
    label: "Sprint 2",
    score: 100,
    previousLabel: "Previous Sprint (Sprint 1)",
    previousScore: 100,
    deltaText: "0%",
  },
  {
    label: "Sprint 3",
    score: 100,
    previousLabel: "Previous Sprint (Sprint 2)",
    previousScore: 100,
    deltaText: "0%",
  },
  {
    label: "Sprint 4",
    score: 100,
    previousLabel: "Previous Sprint (Sprint 3)",
    previousScore: 100,
    deltaText: "0%",
  },
  {
    label: "Sprint 5",
    score: 100,
    previousLabel: "Previous Sprint (Sprint 4)",
    previousScore: 100,
    deltaText: "0%",
  },
];

function getHealthBand(score) {
  if (score >= 80) {
    return {
      statusLabel: "Healthy",
      bandLabel: "Band 80–100",
      strokeColor: "#10b981",
      trackColor: "#dcfce7",
      scoreTextClass: "text-emerald-500",
      pillClass: "border-emerald-200 bg-emerald-50/70 text-emerald-600",
      dotClass: "bg-emerald-500",
    };
  }

  if (score >= 60) {
    return {
      statusLabel: "Needs Attention",
      bandLabel: "Band 60–79",
      strokeColor: "#f59e0b",
      trackColor: "#fef3c7",
      scoreTextClass: "text-amber-500",
      pillClass: "border-amber-200 bg-amber-50/80 text-amber-700",
      dotClass: "bg-amber-500",
    };
  }

  return {
    statusLabel: "Critical",
    bandLabel: "Band 0–59",
    strokeColor: "#ef4444",
    trackColor: "#fee2e2",
    scoreTextClass: "text-rose-600",
    pillClass: "border-rose-200 bg-rose-50/80 text-rose-600",
    dotClass: "bg-rose-500",
  };
}

export default function OverallHealthCard({
  sprints = SPRINTS.slice(0, 5),
  initialSprintIndex = 4,
  dataSource = "GET /api/projects/:id/health",
  summaryText = "Awaiting backend data. Displaying placeholder 100% AI health score across 5 sprints.",
}) {
  const cappedSprints = sprints.slice(0, 5);
  const safeIndex = Math.max(
    0,
    Math.min(cappedSprints.length - 1, initialSprintIndex)
  );
  const [selectedIndex, setSelectedIndex] = useState(safeIndex);

  const activeSprint = cappedSprints[selectedIndex] || {
    label: "Sprint 5",
    score: 100,
    previousLabel: "Previous Sprint (Sprint 4)",
    previousScore: 100,
    deltaText: "0%",
  };

  const clampedScore = Math.max(0, Math.min(100, activeSprint.score ?? 100));
  const band = getHealthBand(clampedScore);

  const radius = 76;
  const strokeWidth = 13;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (clampedScore / 100) * circumference;

  return (
    <section className="h-full w-full min-w-0 flex flex-col justify-between bg-white border border-slate-200/80 rounded-2xl shadow-sm p-5 sm:p-6 font-sans text-slate-800">
      <div>
        {/* Header + Sprint Selector */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
            Overall Health
          </h2>

          <select
            id="overall-health-sprint-select"
            aria-label="Select Sprint"
            value={selectedIndex}
            onChange={(e) => setSelectedIndex(Number(e.target.value))}
            className="px-2.5 py-1 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 shadow-2xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
          >
            {cappedSprints.map((sprint, idx) => (
              <option key={sprint.label} value={idx}>
                {sprint.label}
              </option>
            ))}
          </select>
        </div>

        {/* Awaiting Backend Data Pill */}
        <div className="mt-2.5">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50/90 text-amber-700 text-xs font-medium">
            <svg
              className="w-3.5 h-3.5 text-amber-600 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
            <span>Awaiting backend data</span>
          </span>
        </div>

        {/* Radial Progress Gauge */}
        <div className="mt-5 flex flex-col items-center justify-center">
          <div className="relative w-44 h-44 flex items-center justify-center">
            <svg
              className="w-full h-full -rotate-90"
              viewBox="0 0 200 200"
              aria-label={`AI Score ${clampedScore}%`}
            >
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke={band.trackColor}
                strokeWidth={strokeWidth}
              />
              <circle
                cx="100"
                cy="100"
                r={radius}
                fill="none"
                stroke={band.strokeColor}
                strokeWidth={strokeWidth}
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
              />
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[11px] font-semibold tracking-widest text-slate-400 uppercase">
                AI Score
              </span>
              <span
                className={`text-4xl font-bold tracking-tight mt-0.5 ${band.scoreTextClass}`}
              >
                {clampedScore}
                <span className="text-2xl font-semibold">%</span>
              </span>
              <span className="text-xs text-slate-500 mt-0.5">
                {band.bandLabel}
              </span>
            </div>
          </div>

          {/* Dynamic Band Status Pill */}
          <div
            className={`mt-3.5 inline-flex items-center gap-2 px-3.5 py-1 rounded-full border text-xs font-medium ${band.pillClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${band.dotClass}`} />
            <span>{band.statusLabel}</span>
          </div>
        </div>

        <hr className="my-5 border-slate-100" />

        {/* Previous Sprint Row */}
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-400">
              {activeSprint.previousLabel}
            </p>
            <p className="text-xl font-bold text-slate-800 mt-0.5">
              {activeSprint.previousScore}%
            </p>
          </div>

          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-emerald-200/80 bg-emerald-50/80 text-emerald-600 text-xs font-semibold">
            <svg
              className="w-3.5 h-3.5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
              <polyline points="16 7 22 7 22 13" />
            </svg>
            <span>{activeSprint.deltaText}</span>
          </span>
        </div>

        {/* Status Summary */}
        <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/40 px-3.5 py-3 text-xs leading-relaxed text-slate-600">
          <svg
            className="w-4 h-4 text-amber-500 shrink-0 mt-0.5"
            viewBox="0 0 24 24"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M12 2L14.3 9.7L22 12L14.3 14.3L12 22L9.7 14.3L2 12L9.7 9.7L12 2Z" />
          </svg>
          <p>{summaryText}</p>
        </div>
      </div>

      {/* Breakdown + Bands + Data Source Inside the Card Frame */}
      <div className="mt-5 pt-4 border-t border-slate-100 space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-[#002D62]">
            AI Intelligence Score Breakdown
          </h3>
          <p className="text-xs text-gray-500 mt-0.5">
            Awaiting backend data · Overall {clampedScore}% score
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            80–100
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            60–79
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            0–59
          </span>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold tracking-wider text-slate-400 uppercase">
            Data Source
          </span>
          <code className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[11px] break-all">
            {dataSource}
          </code>
        </div>
      </div>
    </section>
  );
}