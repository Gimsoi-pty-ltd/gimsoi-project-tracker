
import React, { useEffect, useState } from "react";

import {
  LayoutDashboard,
  Activity,
  ShieldAlert,
  CalendarClock,
  ChartColumnIncreasing,
  CalendarDays,
  BriefcaseBusiness,
} from "lucide-react";

const DashboardSidebar = () => {
  const navigationItems = [
    { label: "Overview", icon: LayoutDashboard, id: "overview" },
    { label: "Project Health", icon: Activity, id: "project-health" },
    { label: "Risk Analysis", icon: ShieldAlert, id: "risk-analysis" },
    { label: "Predicted Completion", icon: CalendarClock, id: "predicted-completion" },
    { label: "Delivery Performance", icon: ChartColumnIncreasing, id: "delivery-performance" },
    { label: "Upcoming Milestones", icon: CalendarDays, id: "upcoming-milestones" },
    { label: "Project Portfolio", icon: BriefcaseBusiness, id: "project-portfolio" },
  ];

  const [activeSection, setActiveSection] = useState("overview");

  const handleNavigation = (id) => {
    setActiveSection(id);

    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visibleSections = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (a, b) => b.intersectionRatio - a.intersectionRatio
          );

        if (visibleSections.length > 0) {
          setActiveSection(visibleSections[0].target.id);
        }
      },
      {
        rootMargin: "-15% 0px -65% 0px",
        threshold: [0, 0.25, 0.5, 0.75, 1],
      }
    );

    navigationItems.forEach((item) => {
      const section = document.getElementById(item.id);

      if (section) {
        observer.observe(section);
      }
    });

    return () => observer.disconnect();
  }, []);

  return (
    <aside className="sticky top-6 hidden w-64 shrink-0 self-start rounded-xl border border-gray-200 bg-white p-4 shadow-sm lg:block">
      <h2 className="mb-1 text-base font-semibold text-[#002D62]">
        Intelligence Menu
      </h2>

      <p className="mb-5 text-xs text-gray-500">
        Navigate project insights
      </p>

      <nav className="space-y-1">
        {navigationItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigation(item.id)}
              aria-current={isActive ? "location" : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-all duration-200 ${
                isActive
                  ? "bg-[#002D62] font-semibold text-white shadow-sm"
                  : "text-gray-600 hover:bg-blue-50 hover:text-[#002D62]"
              }`}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </aside>
  );
};

export default DashboardSidebar;
