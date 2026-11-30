
import { ShieldAlert, Clock3 } from "lucide-react";

const RiskScoreCard = () => {
  return (
    <article className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      {/* CARD HEADER */}
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">
            Risk Score
          </p>

          <h3 className="mt-2 text-2xl font-bold text-[#002D62]">
            Awaiting data
          </h3>
        </div>

        <div className="rounded-xl bg-orange-50 p-3 text-orange-600">
          <ShieldAlert size={24} />
        </div>
      </div>

      {/* STATUS */}
      <div className="mt-5">
        <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
          <Clock3 size={14} />
          Awaiting backend data
        </span>
      </div>

      {/* DESCRIPTION */}
      <p className="mt-4 flex-1 text-sm leading-6 text-gray-500">
        Project risk indicators will be displayed here once the approved
        risk calculation service is connected.
      </p>

      {/* SCORE PLACEHOLDER */}
      <div className="mt-5 rounded-lg bg-gray-50 p-4">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-gray-500">
            Risk score
          </span>

          <span className="text-xs font-semibold text-gray-400">
            Not available
          </span>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
          <div className="h-full w-0 rounded-full bg-orange-500" />
        </div>
      </div>

      {/* API FOOTER */}
      <div className="mt-5 border-t border-gray-100 pt-3">
        <p className="text-xs font-medium text-gray-400">
          DATA SOURCE
        </p>

        <code className="mt-1 block break-all text-xs text-gray-500">
          GET /api/projects/:id/risk
        </code>
      </div>
    </article>
  );
};

export default RiskScoreCard;
