
import {
  ArrowRight,
  BriefcaseBusiness,
  FolderKanban,
  Clock3,
  Layers3,
} from "lucide-react";
import { Link } from "react-router-dom";

const ProjectPortfolio = () => {
  return (
    <section className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-3 text-[#002D62]">
              <BriefcaseBusiness size={24} />
            </div>

            <div>
              <h2 className="text-base font-semibold text-[#002D62]">
                Project Portfolio
              </h2>
              <p className="mt-1 text-xs text-gray-500">
                Organisation-wide project overview
              </p>
            </div>
          </div>

          <p className="mt-3 text-sm text-gray-500">
            View and manage projects across your organisation.
          </p>
        </div>

        <Link
          to="/projects"
          className="inline-flex items-center gap-2 rounded-lg bg-[#002D62] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#003B80]"
        >
          View All Projects
          <ArrowRight size={16} />
        </Link>
      </div>

      {/* Portfolio overview */}
      <div className="mt-5 flex min-h-40 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center">
        <div className="mb-3 rounded-full bg-blue-50 p-4 text-[#002D62]">
          <Layers3 size={28} />
        </div>

        <h3 className="text-sm font-semibold text-gray-700">
          Portfolio overview coming soon
        </h3>

        <p className="mt-2 max-w-md text-xs leading-5 text-gray-500">
          Project summaries, current statuses, progress tracking and portfolio
          insights will be displayed here once the project data is connected.
        </p>

        <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
          <Clock3 size={14} />
          Awaiting backend data
        </div>
      </div>

      {/* Footer */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
        <span className="text-xs font-medium text-gray-400">
          PORTFOLIO STATUS
        </span>

        <span className="text-xs text-gray-500">
          Project integration pending
        </span>
      </div>
    </section>
  );
};

export default ProjectPortfolio;
