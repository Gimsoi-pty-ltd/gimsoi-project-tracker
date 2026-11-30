import { BrainCircuit } from "lucide-react";

const DashboardHeader = () => {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex items-center gap-2">
          <div className="rounded-lg bg-blue-50 p-2 text-[#002D62]">
            <BrainCircuit size={23} />
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-gray-900">
            Project Intelligence
          </h1>
        </div>

        <p className="mt-2 text-sm text-gray-500">
          Monitor project health, delivery performance, risks and milestones
          from one place.
        </p>
      </div>

      <span className="w-fit rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-medium text-[#002D62]">
        Intelligence overview
      </span>
    </div>
  );
};

export default DashboardHeader;