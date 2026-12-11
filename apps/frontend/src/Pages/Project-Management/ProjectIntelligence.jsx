import React, { useState } from "react";

import DashboardSidebar from "../../Components/IntelligenceDashboard/sidebar/DashboardSidebar";
import DashboardHeader from "../../Components/IntelligenceDashboard/header/DashboardHeader";
import DashboardFilters from "../../Components/IntelligenceDashboard/header/DashboardFilters";

import ProjectHealthCard from "../../Components/IntelligenceDashboard/metrics/ProjectHealthCard";
import RiskScoreCard from "../../Components/IntelligenceDashboard/metrics/RiskScoreCard";
import PredictedCompletionCard from "../../Components/IntelligenceDashboard/metrics/PredictedCompletionCard";

import ResourceConstraintForecast from "../../Components/IntelligenceDashboard/charts/ResourceConstraintForecast";
import UpcomingMilestones from "../../Components/IntelligenceDashboard/ActiveAlerts/ActiveAlerts";
import ProjectPortfolio from "../../Components/IntelligenceDashboard/portfolio/ProjectPortfolio";
// import ProjectIntelligenceToaster from "../../Dashboard/projectIntelligenceToaster";

const ProjectIntelligence = ({
  portfolios = [],
  summaryPills = [],
  ctaLabel,
  ctaPath,
}) => {
  const [isMenuOpen, setIsMenuOpen] = useState(true);

  const toggleSidebar = () => {
    setIsMenuOpen((prev) => !prev);
  };

  const columns = [
    {
      key: "name",
      label: "Project",
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.code && (
            <span className="text-xs font-medium text-gray-400">
              {row.code}
            </span>
          )}
          <span className="font-semibold text-gray-800">{row.name}</span>
        </div>
      ),
    },
    {
      key: "owner",
      label: "Project Owner",
      cellClass: "text-xs text-gray-600",
    },
    {
      key: "completion",
      label: "Completion",
      render: (row) => {
        const pct = Math.max(0, Math.min(100, Number(row.completion ?? 0)));
        return (
          <div className="flex items-center gap-3">
            <div className="h-1.5 w-20 overflow-hidden rounded-full bg-gray-100">
              <div
                className="h-full rounded-full bg-blue-600"
                style={{ width: `${pct}%` }}
              />
            </div>
            <span className="text-xs font-semibold text-gray-700">{pct}%</span>
          </div>
        );
      },
    },
    {
      key: "riskLevel",
      label: "Risk",
      render: (row) => {
        const riskDisplay =
          row.riskScore !== undefined && row.riskLevel
            ? `${row.riskScore} · ${row.riskLevel}`
            : row.riskLevel || "";
        return <span className="text-xs font-medium">{riskDisplay}</span>;
      },
    },
    {
      key: "status",
      label: "Status",
      render: (row) =>
        row.status ? (
          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
            {row.status}
          </span>
        ) : null,
    },
    {
      key: "forecastFinish",
      label: "Forecast Finish",
      headerClass: "text-right",
      cellClass: "text-right text-xs text-gray-500",
    },
  ];
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex ">
      <div className=" shrink-0">
        {/* LEFT INTELLIGENCE MENU */}
        <DashboardSidebar isMenuOpen={isMenuOpen} onToggle={toggleSidebar} />
      </div>

      <main
        id="overview"
        className={`min-w-0 min-h-screen flex-1 space-y-8 p-4 sm:p-6 lg:p-8 transition-all duration-300 ${
          isMenuOpen ? "ml-64" : "ml-20"
        }`}
      >
        <DashboardHeader />

        <DashboardFilters />

        {/* LEFT SIDEBAR + RIGHT DASHBOARD */}
        <div className="flex items-start gap-6 w-auto">
          {/* RIGHT DASHBOARD CONTENT */}
          <div className="min-w-0 flex-1 space-y-8">
            {/* ROW 1: PROJECT INTELLIGENCE */}
            <section id="project-health" className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-[#002D62]">
                  Project Intelligence
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Understand the health, risk and expected delivery of your
                  projects.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                <ProjectHealthCard />

                <div id="risk-analysis" className="min-w-0">
                  <RiskScoreCard />
                </div>

                <div id="predicted-completion" className="min-w-0">
                  <PredictedCompletionCard />
                </div>
              </div>
            </section>

            {/* ROW 2: DELIVERY OVERVIEW */}
            <section className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold text-[#002D62]">
                  Delivery Overview
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Track delivery performance and important project milestones.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div id="resource-constraint-forecast" className="min-w-0">
                  <ResourceConstraintForecast />
                </div> 

                <div id="upcoming-milestones" className="min-w-0">
                  <UpcomingMilestones />
                </div>
              </div>
            </section>

            {/* ROW 3: PROJECT PORTFOLIO */}
            <section id="project-portfolio" className="space-y-4">
              
              <div>
                <h2 className="text-lg font-semibold text-[#002D62]">
                  Project Portfolio
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Get an overview of projects across your organisation.
                </p>
              </div>
              <ProjectPortfolio
                portfolios={portfolios}
                columns={columns}
                summaryPills={summaryPills}
                ctaLabel={ctaLabel}
                ctaPath={ctaPath}
              />
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ProjectIntelligence;
