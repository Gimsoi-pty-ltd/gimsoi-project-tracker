const DashboardFilters = () => {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 shadow-sm">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
          Project scope
        </p>
        <p className="mt-1 text-sm font-semibold text-gray-700">
          All projects
        </p>
      </div>

      <div className="hidden h-8 w-px bg-gray-200 sm:block" />

      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-gray-400">
          Reporting period
        </p>
        <p className="mt-1 text-sm font-semibold text-gray-700">
          Current project data
        </p>
      </div>

      <p className="ml-auto text-xs text-gray-400">
        Display filters will be connected to project data in a later step.
      </p>
    </div>
  );
};

export default DashboardFilters;