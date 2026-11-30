
import { CalendarClock, Clock3 } from "lucide-react";

const PredictedCompletionCard = () => {
  return (
    <article className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      {/* CARD HEADER */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-gray-500">
            Predicted Delay / Completion
          </p>

          <h3 className="mt-2 text-2xl font-bold text-[#002D62]">
            Awaiting data
          </h3>
        </div>

        <div className="rounded-xl bg-purple-50 p-3 text-purple-600">
          <CalendarClock size={24} />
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
        Delivery predictions and estimated completion information will appear
        once the approved delay-risk calculation service is connected.
      </p>

      {/* PREDICTION PLACEHOLDER */}
      <div className="mt-5 rounded-lg bg-gray-50 p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-medium text-gray-500">
            Expected completion
          </span>

          <span className="text-xs font-semibold text-gray-400">
            Not available
          </span>
        </div>

        <div className="flex items-center gap-2 text-gray-400">
          <CalendarClock size={18} />
          <span className="text-sm">No prediction available</span>
        </div>
      </div>

      {/* API FOOTER */}
      <div className="mt-5 border-t border-gray-100 pt-3">
        <p className="text-xs font-medium text-gray-400">
          DATA SOURCE
        </p>

        <code className="mt-1 block break-all text-xs text-gray-500">
          GET /api/projects/:id/delay-risk
        </code>
      </div>
    </article>
  );
};

export default PredictedCompletionCard;
