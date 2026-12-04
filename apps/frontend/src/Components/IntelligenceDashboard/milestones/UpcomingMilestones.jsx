import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { CalendarDays, Clock3, AlertTriangle, ChevronRight } from "lucide-react";
import { useProjectStore } from "../../../store/projectStore";


const API_BASE = "/api";

// Window shown by the card: the next 14 days.
const WINDOW_DAYS = 14;

const STATUS_LABELS = {
  "on-track": "On track",
  attention: "Attention",
};

const STATUS_CLASSES = {
  "on-track": "bg-emerald-50 text-emerald-700",
  attention: "bg-amber-50 text-amber-700",
};

// Small fetch helper: sends auth cookies with every request.
const getJson = async (path) => {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`Request failed with status ${res.status}`);
  return res.json();
};

// Maps backend milestone health to the status pill.
const deriveStatus = (taskCounts = {}, healthScore = 0) => {
  if (
    (taskCounts.overdueCount || 0) > 0 ||
    (taskCounts.blockedCount || 0) > 0 ||
    healthScore < 60
  ) {
    return "attention";
  }
  return "on-track";
};

const UpcomingMilestones = () => {
  const navigate = useNavigate();
  const setCurrentProject = useProjectStore((state) => state.setCurrentProject);

  const [milestones, setMilestones] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;

    const fetchUpcomingMilestones = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const now = new Date();
        const horizon = new Date(now.getTime() + WINDOW_DAYS * 24 * 60 * 60 * 1000);

        // 1. Get the active projects in the portfolio.
        const projectsRes = await getJson("/projects?limit=100");
        const projects = (projectsRes?.data ?? []).filter(
          (p) => p.status === "ACTIVE"
        );

        // 2. Collect ACTIVE phases ending within the next 14 days,
        // including any that are already overdue (they show as "Attention").
        const candidates = [];
        for (const project of projects) {
          try {
            const phasesRes = await getJson(
              `/phases?projectId=${project.id}&limit=100`
            );
            (phasesRes?.data ?? []).forEach((phase) => {
              if (phase.status !== "ACTIVE" || !phase.endDate) return;
              const end = new Date(phase.endDate);
              if (!Number.isNaN(end.getTime()) && end <= horizon) {
                candidates.push({ phase, project });
              }
            });
          } catch {
            // Skip projects whose phases cannot be read.
          }
        }

        // 3. Fetch milestone status for each candidate phase.
        const rows = await Promise.all(
          candidates.map(async ({ phase, project }) => {
            const end = new Date(phase.endDate);
            let status = null;
            try {
              const statusRes = await getJson(`/phases/${phase.id}/milestone`);
              status = statusRes?.data ?? null;
            } catch {
              // Keep the row even if health data is unavailable.
            }
            return {
              id: phase.id,
              date: end.toISOString(),
              day: String(end.getDate()).padStart(2, "0"),
              month: end
                .toLocaleString("en-US", { month: "short" })
                .toUpperCase(),
              title: phase.name,
              project,
              status: status
                ? deriveStatus(status.taskCounts, status.healthScore)
                : "on-track",
            };
          })
        );

        rows.sort((a, b) => new Date(a.date) - new Date(b.date));
        if (active) setMilestones(rows);
      } catch (err) {
        if (active)
          setError(err?.message || "Failed to load upcoming milestones");
      } finally {
        if (active) setIsLoading(false);
      }
    };

    fetchUpcomingMilestones();

    return () => {
      active = false;
    };
  }, []);

  // Open the Phases page for the milestone's project.
  // The Phases page loads the phases of the currently selected project,
  // so select that project first, then navigate.
  const handleOpenMilestone = (milestone) => {
    if (milestone.project) setCurrentProject(milestone.project);
    navigate("/phases");
  };

  return (
    <section className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#002D62]">
            Upcoming Milestones
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Important project dates and targets
          </p>
        </div>

        <div className="rounded-xl bg-blue-50 p-3 text-[#002D62]">
          <CalendarDays size={24} />
        </div>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="mt-5 flex min-h-56 flex-1 flex-col items-center justify-center text-gray-400">
          <Clock3 size={24} className="mb-3 animate-pulse" />
          <p className="text-sm font-medium">Loading milestones…</p>
        </div>
      )}

      {/* Error state */}
      {!isLoading && error && (
        <div className="mt-5 flex min-h-56 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-amber-300 bg-amber-50 px-4 py-6 text-center">
          <div className="mb-4 rounded-full bg-amber-100 p-4 text-amber-600">
            <AlertTriangle size={28} />
          </div>
          <h3 className="text-sm font-semibold text-amber-800">
            Couldn't load milestones
          </h3>
          <p className="mt-2 max-w-sm text-xs leading-5 text-amber-700">
            {error}
          </p>
          <button
            type="button"
            onClick={fetchUpcomingMilestones}
            className="mt-5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && milestones.length === 0 && (
        <div className="mt-5 flex min-h-56 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center">
          <h3 className="text-sm font-semibold text-gray-700">
            No milestones in the next 14 days
          </h3>
          <p className="mt-2 max-w-sm text-xs leading-5 text-gray-500">
            No active phases have target dates within the upcoming window.
          </p>
        </div>
      )}

      {/* Milestone list — each row is a button that opens the Phases page */}
      {!isLoading && !error && milestones.length > 0 && (
        <ul className="mt-5 flex-1 divide-y divide-gray-100">
          {milestones.map((milestone) => (
            <li key={milestone.id} className="py-1.5">
              <button
                type="button"
                onClick={() => handleOpenMilestone(milestone)}
                aria-label={`Open milestone ${milestone.title}${
                  milestone.project ? ` for ${milestone.project.name}` : ""
                }`}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <time
                  dateTime={milestone.date}
                  className="flex w-14 shrink-0 flex-col items-center rounded-lg bg-blue-50 px-2 py-2 text-[#002D62]"
                >
                  <span className="text-lg font-bold leading-5">
                    {milestone.day}
                  </span>
                  <span className="mt-1 text-xs font-semibold">
                    {milestone.month}
                  </span>
                </time>

                <div className="min-w-32 flex-1">
                  <p className="break-words text-sm font-semibold text-gray-800">
                    {milestone.title}
                  </p>
                  {milestone.project?.name && (
                    <p className="mt-0.5 text-xs text-gray-500">
                      {milestone.project.name}
                    </p>
                  )}
                </div>

                <span
                  className={`flex-none rounded-full px-3 py-1 text-xs font-semibold ${STATUS_CLASSES[milestone.status]}`}
                >
                  {STATUS_LABELS[milestone.status]}
                </span>

                <ChevronRight
                  size={18}
                  className="flex-none text-gray-400"
                  aria-hidden="true"
                />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Footer */}
      <div className="mt-5 border-t border-gray-100 pt-3">
        <p className="text-xs font-medium text-gray-400">DATA STATUS</p>
        <p className="mt-1 text-xs text-gray-500">
          {isLoading
            ? "Fetching milestone data from the API…"
            : error
            ? "Milestone data unavailable"
            : milestones.length > 0
            ? `${milestones.length} milestone${milestones.length > 1 ? "s" : ""} in the next 14 days — click to open`
            : "No upcoming milestones in the next 14 days"}
        </p>
      </div>
    </section>
  );
};

export default UpcomingMilestones;