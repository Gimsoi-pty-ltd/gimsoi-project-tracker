import { ArrowRight, CalendarDays } from "lucide-react";
import { Link } from "react-router-dom";

// Example dates from the Sprint 5 task plan. This is not live data.
const milestones = [
  {
    date: "2026-11-27",
    day: "27",
    month: "NOV",
    title: "Platform UAT sign-off",
  },
  {
    date: "2026-11-30",
    day: "30",
    month: "NOV",
    title: "Data migration rehearsal",
  },
  {
    date: "2026-12-04",
    day: "04",
    month: "DEC",
    title: "Security readiness review",
  },
];

export default function UpcomingMilestones() {
  return (
    <section
      aria-labelledby="upcoming-milestones-title"
      className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="rounded-xl bg-blue-50 p-3 text-[#002D62]">
            <CalendarDays size={22} aria-hidden="true" />
          </span>
          <div>
            <h2
              id="upcoming-milestones-title"
              className="text-base font-semibold text-[#002D62]"
            >
              Upcoming Milestones
            </h2>
            <p className="mt-1 text-sm text-gray-500">Next 14 days</p>
          </div>
        </div>

        <Link
          to="/phases"
          aria-label="View all milestones for the selected project"
          className="inline-flex items-center gap-1 rounded-md px-1 py-1 text-sm font-semibold text-blue-700 hover:text-blue-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
        >
          View all <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>

      <ul className="mt-5 flex-1 divide-y divide-gray-100">
        {milestones.map((milestone) => (
          <li
            key={milestone.date}
            className="flex flex-wrap items-center gap-3 py-4"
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

            <p className="min-w-32 flex-1 break-words text-sm font-semibold text-gray-800">
              {milestone.title}
            </p>

            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-medium text-gray-700">
              Status not provided
            </span>
          </li>
        ))}
      </ul>

      
    </section>
  );
}