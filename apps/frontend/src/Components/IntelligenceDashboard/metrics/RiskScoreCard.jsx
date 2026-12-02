
import { ShieldAlert, Clock3, Info } from "lucide-react";


const getRiskLevel = (score) => {
  if (score <= 30) {
    return {
      label: "Low",
      color: "green",
    };
  }

  if (score <= 70) {
    return {
      label: "Medium",
      color: "amber",
    };
  }

  if (score <= 89) {
    return {
      label: "High",
      color: "orange",
    };
  }

  return {
    label: "Critical",
    color: "red",
  };
};
const getRiskDescription = (risk) => {
  if (!risk) return "Risk information is currently unavailable.";

  switch (risk.label) {
    case "Low":
      return "The project currently has a low risk level. Continue monitoring progress.";

    case "Medium":
      return "The project has potential risk indicators that require attention.";

    case "High":
      return "The project has significant risk indicators that may affect delivery.";

    case "Critical":
      return "The project requires immediate attention to address critical risks.";

    default:
      return "Risk information is currently unavailable.";
  }
};

const RiskScoreCard = ({
  riskScore = null,
  isLoading = false,
}) => {
  const risk = riskScore !== null ? getRiskLevel(riskScore) : null;
  return (
    <article className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      
{/* CARD HEADER */}
<div className="flex items-start justify-between">
  <div>
    <div className="group relative flex items-center gap-2">
      <p className="text-sm font-medium text-gray-500">
        Risk Score
      </p>

      <button
        type="button"
        aria-label="More information about the Risk Score"
        aria-describedby="risk-score-tooltip"
        className="text-gray-400 transition-colors hover:text-[#002D62] focus:text-[#002D62]"
      >
        <Info size={16} />
      </button>

      {/* INFORMATION TOOLTIP */}
      <div
        id="risk-score-tooltip"
        role="tooltip"
        className="invisible absolute left-0 top-7 z-20 w-72 rounded-lg border border-gray-200 bg-white p-4 text-left opacity-0 shadow-lg transition-all duration-200 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
      >
        <p className="mb-2 text-sm font-semibold text-[#002D62]">
          About the Risk Score
        </p>

        <p className="text-xs leading-5 text-gray-600">
          The Risk Score provides an indication of the level of risk
          associated with a project. It helps understand
          potential challenges that could affect project delivery.
        </p>

        <p className="mt-3 text-xs leading-5 text-gray-600">
          <strong>Why it matters:</strong> It helps identify projects
          that may need attention and supports early decision-making
          to reduce potential delays and disruptions.
        </p>
      </div>
    </div>

    <h3 className="mt-2 text-2xl font-bold text-[#002D62]">
      {isLoading
        ? "Loading..."
        : riskScore !== null
          ? `${riskScore}%`
          : "Awaiting data"}
    </h3>
  </div>

  <div className="rounded-xl bg-orange-50 p-3 text-orange-600">
    <ShieldAlert size={24} />
  </div>
</div>


      
{/* STATUS */}
<div className="mt-5">
  {isLoading ? (
  <span className="inline-flex items-center gap-2 rounded-full bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-600">
    <Clock3 size={14} />
    Loading risk data...
  </span>
) : risk ? (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1.5 text-xs font-semibold ${
        risk.color === "green"
          ? "bg-green-50 text-green-700"
          : risk.color === "amber"
            ? "bg-amber-50 text-amber-700"
            : risk.color === "orange"
              ? "bg-orange-50 text-orange-700"
              : "bg-red-50 text-red-700"
      }`}
    >
      {risk.label}
    </span>
  ) : (
    <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
      <Clock3 size={14} />
      Awaiting backend data
    </span>
  )}
</div>


      {/* DESCRIPTION */}
      <p className="mt-4 text-sm leading-6 text-gray-500">
         {getRiskDescription(risk)}
      </p>

      
{/* RISK SCORE GAUGE */}
<div className="mt-5 rounded-lg bg-gray-50 p-4">
  <div className="mb-2 flex items-center justify-between">
    <span className="text-xs font-medium text-gray-500">
      Risk score
    </span>

    <span className="text-xs font-semibold text-gray-500">
      {riskScore !== null ? `${riskScore}%` : "Not available"}
    </span>
  </div>

  <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
    <div
      className={`h-full rounded-full ${
  risk?.color === "green"
    ? "bg-green-500"
    : risk?.color === "amber"
      ? "bg-amber-500"
      : risk?.color === "orange"
        ? "bg-orange-500"
        : risk?.color === "red"
          ? "bg-red-600"
          : "bg-gray-300"
} transition-all duration-500`}
      style={{
        width: `${riskScore ?? 0}%`,
      }}
    />
  </div>
</div>
    </article>
  );
};

export default RiskScoreCard;
