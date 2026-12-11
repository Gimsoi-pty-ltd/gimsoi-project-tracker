import React from "react";

import DashboardSidebar from "../../Components/IntelligenceDashboard/sidebar/DashboardSidebar";
import DashboardHeader from "../../Components/IntelligenceDashboard/header/DashboardHeader";
import DashboardFilters from "../../Components/IntelligenceDashboard/header/DashboardFilters";

import ProjectHealthCard from "../../Components/IntelligenceDashboard/metrics/ProjectHealthCard";
import RiskScoreCard from "../../Components/IntelligenceDashboard/metrics/RiskScoreCard";
import PredictedCompletionCard from "../../Components/IntelligenceDashboard/metrics/PredictedCompletionCard";

import ResourceConstraintForecast from "../../Components/IntelligenceDashboard/charts/ResourceConstraintForecast";
import UpcomingMilestones from "../../Components/IntelligenceDashboard/milestones/UpcomingMilestones";
import ProjectPortfolio from "../../Components/IntelligenceDashboard/portfolio/ProjectPortfolio";

const ProjectIntelligence = () => {
  return (
    <div className="min-h-screen bg-[#F8FAFC] flex ">
      <main
        id="overview"
        className="h-screen w-full flex-1 max-w-[1920px] space-y-8 p-4 sm:p-6 lg:p-8"
      >
        <DashboardHeader />

        <DashboardFilters />

        {/* LEFT SIDEBAR + RIGHT DASHBOARD */}
        <div className="flex items-start gap-6">
          {/* LEFT INTELLIGENCE MENU */}
          <DashboardSidebar />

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

              <ProjectPortfolio />
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ProjectIntelligence;
