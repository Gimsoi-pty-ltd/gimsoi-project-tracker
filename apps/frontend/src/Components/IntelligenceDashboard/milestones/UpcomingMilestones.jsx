
import { CalendarDays, Flag, Clock3, Milestone } from "lucide-react";

const UpcomingMilestones = () => {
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

      {/* Status */}
      <div className="mt-5">
        <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
          <Clock3 size={14} />
          Awaiting project data
        </span>
      </div>

      {/* Milestone placeholder */}
      <div className="mt-5 flex min-h-56 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center">
        <div className="mb-4 rounded-full bg-blue-50 p-4 text-[#002D62]">
          <Milestone size={28} />
        </div>

        <h3 className="text-sm font-semibold text-gray-700">
          Your project milestones will appear here
        </h3>

        <p className="mt-2 max-w-sm text-xs leading-5 text-gray-500">
          Upcoming deadlines, milestone dates and project targets will be
          displayed here once connected to the project data.
        </p>

        {/* Decorative timeline */}
        <div className="mt-6 flex w-full max-w-xs items-center justify-center">
          <div className="h-2 w-2 rounded-full bg-blue-300" />
          <div className="h-0.5 flex-1 bg-gray-300" />
          <div className="h-3 w-3 rounded-full border-2 border-blue-400 bg-white" />
          <div className="h-0.5 flex-1 bg-gray-300" />
          <div className="h-2 w-2 rounded-full bg-blue-300" />
        </div>

        <div className="mt-2 flex w-full max-w-xs justify-between text-[10px] font-medium text-gray-400">
          <span>Milestone 1</span>
          <span>Milestone 2</span>
          <span>Milestone 3</span>
        </div>
      </div>

      {/* Footer */}
      <div className="mt-5 border-t border-gray-100 pt-3">
        <p className="text-xs font-medium text-gray-400">
          DATA STATUS
        </p>
        <p className="mt-1 text-xs text-gray-500">
          Waiting for milestone dates and project targets
        </p>
      </div>
    </section>
  );
};

export default UpcomingMilestones;
