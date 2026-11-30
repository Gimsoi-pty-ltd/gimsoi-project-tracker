
import { BarChart3, Clock3, TrendingUp } from "lucide-react";

const DeliveryPerformance = () => {
  return (
    <section className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#002D62]">
            Delivery Performance
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            An overview of project delivery progress
          </p>
        </div>

        <div className="rounded-xl bg-blue-50 p-3 text-[#002D62]">
          <BarChart3 size={24} />
        </div>
      </div>

      {/* Status */}
      <div className="mt-5">
        <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
          <Clock3 size={14} />
          Awaiting backend data
        </span>
      </div>

      {/* Chart placeholder */}
      <div className="mt-5 flex min-h-56 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center">
        <div className="mb-4 rounded-full bg-blue-50 p-4 text-[#002D62]">
          <TrendingUp size={28} />
        </div>

        <h3 className="text-sm font-semibold text-gray-700">
          Delivery insights coming soon
        </h3>

        <p className="mt-2 max-w-sm text-xs leading-5 text-gray-500">
          Project completion rates, delivery trends and performance comparisons
          will be displayed here once the backend data is available.
        </p>

        {/* Decorative chart bars */}
        <div className="mt-6 flex h-12 items-end gap-2 opacity-40">
          <div className="h-5 w-5 rounded-t bg-blue-300" />
          <div className="h-8 w-5 rounded-t bg-blue-400" />
          <div className="h-6 w-5 rounded-t bg-blue-300" />
          <div className="h-10 w-5 rounded-t bg-blue-500" />
          <div className="h-7 w-5 rounded-t bg-blue-400" />
          <div className="h-11 w-5 rounded-t bg-blue-600" />
        </div>
      </div>

      {/* Footer */}
      <div className="mt-5 border-t border-gray-100 pt-3">
        <p className="text-xs font-medium text-gray-400">
          DATA STATUS
        </p>
        <p className="mt-1 text-xs text-gray-500">
          Waiting for delivery performance metrics
        </p>
      </div>
    </section>
  );
};

export default DeliveryPerformance;
