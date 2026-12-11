import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  ChevronRight,
  Clock3,
  ShieldCheck,
} from "lucide-react";

/**
 * Drop-in Active Alerts card.
 * Pure component: no Router, no Zustand store, no external CSS.
 * Pass onViewAll / onAlertSelect if the parent should handle navigation.
 *
 * If the live alerts API fails for any reason (404, CORS, non-JSON HTML,
 * 500, offline), the card shows five clearly-labelled demo rows instead of
 * an error, so the dashboard card still renders.
 */

// In development Vite proxies /api to the backend (see vite.config.js).
// In production this matches the project's src/api/api.js default.
// Override with VITE_API_BASE_URL if your backend lives elsewhere.
// Optional chaining keeps this safe even if import.meta.env is unavailable.
const API_MODE = import.meta.env?.MODE || "development";
const API_BASE =
  import.meta.env?.VITE_API_BASE_URL ||
  (API_MODE === "development"
    ? "/api"
    : "https://the-tracker-10139428719.development.catalystappsail.com/api");

// Number of alert rows shown in the dashboard card.
const ALERT_LIMIT = 5;

// Visible marker: if you do not see "v3" in the card header,
// the browser is still loading an older copy of this file.
const CARD_VERSION = "v3";

const SEVERITY_ORDER = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

const SEVERITY_LABELS = {
  CRITICAL: "Critical",
  HIGH: "High",
  MEDIUM: "Medium",
  LOW: "Low",
};

const SEVERITY_CLASSES = {
  CRITICAL: "bg-red-50 text-red-700",
  HIGH: "bg-orange-50 text-orange-700",
  MEDIUM: "bg-amber-50 text-amber-700",
  LOW: "bg-emerald-50 text-emerald-700",
};

// Used only when GET /api/alerts returns 404 (route not mounted).
const DEMO_ALERTS = [
  {
    id: "demo-health",
    label: "Health Score falls below threshold",
    projectName: "Portfolio",
    severity: "CRITICAL",
    createdAt: new Date(Date.now() - 12 * 60 * 1000).toISOString(),
  },
  {
    id: "demo-risk",
    label: "Risk Score exceeds threshold",
    projectName: "Portfolio",
    severity: "HIGH",
    createdAt: new Date(Date.now() - 35 * 60 * 1000).toISOString(),
  },
  {
    id: "demo-delay",
    label: "Delay probability exceeds threshold",
    projectName: "Portfolio",
    severity: "HIGH",
    createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "demo-resource",
    label: "Resource constraints increase",
    projectName: "Portfolio",
    severity: "MEDIUM",
    createdAt: new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: "demo-milestone",
    label: "Milestone risk increases",
    projectName: "Portfolio",
    severity: "MEDIUM",
    createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
  },
].map((alert) => ({
  projectId: null,
  project: { id: null, name: "Portfolio" },
  title: alert.label,
  message: "Demo alert — live alerts API unavailable.",
  category: "GENERAL",
  status: "OPEN",
  openKey: null,
  metadata: {},
  ...alert,
}));

// Small fetch helper: sends auth cookies with every request.
const getJson = async (path) => {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`Request failed with status ${res.status}`);

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("application/json")) {
    throw new Error(
      `Expected JSON but received ${contentType || "an unknown response"} (status ${res.status})`
    );
  }

  return res.json();
};

// Backend stores Alert.metadata as a JSON string.
const parseMetadata = (value) => {
  if (!value) return {};
  if (typeof value === "object" && !Array.isArray(value)) return value;
  if (typeof value !== "string") return {};

  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
};

// Short executive-facing rule name shown in the card.
const getAlertLabel = (alert) => {
  const category = String(alert.category || "").toUpperCase();
  const haystack = `${alert.title || ""} ${alert.message || ""} ${
    alert.openKey || ""
  }`.toLowerCase();

  if (category === "HEALTH") return "Health Score falls below threshold";
  if (category === "RISK") return "Risk Score exceeds threshold";

  if (category === "SCHEDULE") {
    const isDelayRisk =
      alert.metadata?.predictedDelayRisk != null ||
      haystack.includes("delay risk") ||
      String(alert.openKey || "").includes("delay-risk");

    return isDelayRisk
      ? "Delay probability exceeds threshold"
      : "Project is past its target end date";
  }

  if (category === "RESOURCE") return "Resource constraints increase";
  if (category === "MILESTONE") return "Milestone risk increases";

  return alert.title || "Project threshold exceeded";
};

// Converts a row from GET /api/alerts into the shape this card needs.
const normalizeAlert = (record = {}) => {
  const metadata = parseMetadata(record.metadata);
  const project = record.project || metadata.project || {};
  const severity = String(record.severity || "MEDIUM").toUpperCase();
  const category = String(record.category || "GENERAL").toUpperCase();
  const createdAt = record.createdAt || record.updatedAt || null;

  const alert = {
    id: String(
      record.id ||
        `${project.id || "project"}-${category}-${createdAt || "current"}`
    ),
    projectId: record.projectId || project.id || null,
    project,
    projectName: project.name || metadata.projectName || "Portfolio",
    title: record.title || "Project threshold exceeded",
    message: record.message || "",
    category,
    severity,
    status: String(record.status || "OPEN").toUpperCase(),
    createdAt,
    openKey: record.openKey || metadata.key || null,
    metadata,
  };

  return { ...alert, label: getAlertLabel(alert) };
};

const formatRelativeTime = (value) => {
  if (!value) return "Time unavailable";

  const timestamp = new Date(value).getTime();
  if (!Number.isFinite(timestamp)) return "Time unavailable";

  const seconds = Math.round((timestamp - Date.now()) / 1000);
  const absolute = Math.abs(seconds);
  const future = seconds > 0;

  if (absolute < 60) return future ? "in a moment" : "just now";

  const units = [
    [31_536_000, "year"],
    [2_592_000, "month"],
    [604_800, "week"],
    [86_400, "day"],
    [3_600, "hour"],
    [60, "minute"],
  ];

  for (const [unitSeconds, unitLabel] of units) {
    if (absolute >= unitSeconds) {
      const amount = Math.floor(absolute / unitSeconds);
      const phrase = `${amount} ${unitLabel}${amount === 1 ? "" : "s"}`;
      return future ? `in ${phrase}` : `${phrase} ago`;
    }
  }

  return "just now";
};

// HashRouter needs #/ links, not plain / links.
const defaultProjectHref = (alert) =>
  alert.projectId ? `#/projects/${alert.projectId}` : "#/projects";

const ActiveAlerts = ({
  onViewAll,
  onAlertSelect,
  alertsHref = "#/alerts",
  getProjectHref = defaultProjectHref,
  useDemoFallback = true,
}) => {
  const [alerts, setAlerts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [usingDemoData, setUsingDemoData] = useState(false);
  const [apiError, setApiError] = useState(null);

  // Defined outside the effect so the Retry button can call it.
  const loadAlerts = useCallback(
    async (isActive = () => true) => {
      setIsLoading(true);
      setError(null);
      setUsingDemoData(false);
      setApiError(null);

      try {
        const response = await getJson(
          `/alerts?status=OPEN&limit=${ALERT_LIMIT}`
        );
        if (!isActive()) return;

        const records = Array.isArray(response?.data) ? response.data : [];
        const rows = records
          .map(normalizeAlert)
          .filter((alert) => alert.status === "OPEN")
          .sort((a, b) => {
            const severityDifference =
              (SEVERITY_ORDER[b.severity] ?? 0) -
              (SEVERITY_ORDER[a.severity] ?? 0);

            if (severityDifference !== 0) return severityDifference;

            const timeA = new Date(a.createdAt || 0).getTime();
            const timeB = new Date(b.createdAt || 0).getTime();
            return (
              (Number.isFinite(timeB) ? timeB : 0) -
              (Number.isFinite(timeA) ? timeA : 0)
            );
          })
          .slice(0, ALERT_LIMIT);

        setAlerts(rows);
      } catch (err) {
        if (!isActive()) return;

        const message = err?.message || "Failed to load active alerts";

        // Any live-API failure (404, CORS, non-JSON HTML, 500, offline)
        // still leaves a usable card with clearly-labelled sample rows.
        if (useDemoFallback) {
          setAlerts(DEMO_ALERTS);
          setUsingDemoData(true);
          setApiError(message);
          setError(null);
        } else {
          setError(message);
        }
      } finally {
        if (isActive()) setIsLoading(false);
      }
    },
    [useDemoFallback]
  );

  useEffect(() => {
    let active = true;
    loadAlerts(() => active);

    return () => {
      active = false;
    };
  }, [loadAlerts]);

  const handleViewAllClick = (event) => {
    if (!onViewAll) return;
    event.preventDefault();
    onViewAll(alerts);
  };

  const handleAlertClick = (event, alert) => {
    if (!onAlertSelect) return;
    event.preventDefault();
    onAlertSelect(alert);
  };

  return (
    <section className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-[#002D62]">
              Active Alerts
            </h2>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500">
              {CARD_VERSION}
            </span>
            {!isLoading && !error && alerts.length > 0 && (
              <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-semibold text-red-700">
                {alerts.length}
              </span>
            )}
            {usingDemoData && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">
                Demo
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-gray-500">
            Threshold breaches and delivery risks
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href={alertsHref}
            onClick={handleViewAllClick}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#002D62] transition-colors hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            View All
            <ChevronRight size={14} aria-hidden="true" />
          </a>

          <div className="rounded-xl bg-blue-50 p-3 text-[#002D62]">
            <Bell size={24} />
          </div>
        </div>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="mt-5 flex min-h-56 flex-1 flex-col items-center justify-center text-gray-400">
          <Clock3 size={24} className="mb-3 animate-pulse" />
          <p className="text-sm font-medium">Loading active alerts…</p>
        </div>
      )}

      {/* Error state */}
      {!isLoading && error && (
        <div className="mt-5 flex min-h-56 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-amber-300 bg-amber-50 px-4 py-6 text-center">
          <div className="mb-4 rounded-full bg-amber-100 p-4 text-amber-600">
            <AlertTriangle size={28} />
          </div>
          <h3 className="text-sm font-semibold text-amber-800">
            Couldn't load alerts
          </h3>
          <p className="mt-2 max-w-sm text-xs leading-5 text-amber-700">
            {error}
          </p>
          <button
            type="button"
            onClick={() => loadAlerts()}
            className="mt-5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty state */}
      {!isLoading && !error && alerts.length === 0 && (
        <div className="mt-5 flex min-h-56 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center">
          <div className="mb-4 rounded-full bg-emerald-100 p-4 text-emerald-600">
            <ShieldCheck size={28} />
          </div>
          <h3 className="text-sm font-semibold text-gray-700">
            No active alerts
          </h3>
          <p className="mt-2 max-w-sm text-xs leading-5 text-gray-500">
            All monitored project thresholds are currently clear.
          </p>
        </div>
      )}

      {/* Alert list */}
      {!isLoading && !error && alerts.length > 0 && (
        <ul className="mt-5 flex-1 divide-y divide-gray-100">
          {alerts.map((alert) => (
            <li key={alert.id} className="py-1.5">
              <a
                href={getProjectHref(alert)}
                onClick={(event) => handleAlertClick(event, alert)}
                title={alert.message || alert.title}
                aria-label={`Open ${alert.label}${
                  alert.projectName ? ` for ${alert.projectName}` : ""
                }`}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left transition-colors hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
                  <AlertTriangle size={20} aria-hidden="true" />
                </span>

                <div className="min-w-32 flex-1">
                  <p className="break-words text-sm font-semibold text-gray-800">
                    {alert.label}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">
                    {alert.projectName} · {formatRelativeTime(alert.createdAt)}
                  </p>
                </div>

                <span
                  className={`flex-none rounded-full px-3 py-1 text-xs font-semibold ${
                    SEVERITY_CLASSES[alert.severity] ||
                    "bg-gray-50 text-gray-700"
                  }`}
                >
                  {SEVERITY_LABELS[alert.severity] || alert.severity}
                </span>

                <ChevronRight
                  size={18}
                  className="flex-none text-gray-400"
                  aria-hidden="true"
                />
              </a>
            </li>
          ))}
        </ul>
      )}

      {/* Footer */}
      <div className="mt-5 border-t border-gray-100 pt-3">
        <p className="text-xs font-medium text-gray-400">DATA STATUS</p>
        <p className="mt-1 text-xs text-gray-500">
          {isLoading
            ? "Fetching active alerts from the API…"
            : error
            ? "Alert data unavailable"
            : usingDemoData
            ? "Demo data — live alerts API unavailable"
            : alerts.length > 0
            ? `${alerts.length} active alert${
                alerts.length > 1 ? "s" : ""
              } — click to open`
            : "No active threshold breaches"}
        </p>
        {usingDemoData && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <p className="text-xs leading-5 text-amber-600">
              Live alerts unavailable{apiError ? `: ${apiError}` : ""}. Showing
              sample rows.
            </p>
            <button
              type="button"
              onClick={() => loadAlerts()}
              className="rounded-md border border-amber-300 bg-white px-2 py-1 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-50"
            >
              Retry live data
            </button>
          </div>
        )}
        <p className="mt-2 text-xs leading-5 text-gray-400">
          AI supports decisions; it does not approve actions or modify project
          data.
        </p>
      </div>
    </section>
  );
};

export default ActiveAlerts;
