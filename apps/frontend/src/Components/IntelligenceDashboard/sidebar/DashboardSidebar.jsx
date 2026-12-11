import React, { useEffect, useState } from "react";

import {
  LayoutDashboard,
  Activity,
  ShieldAlert,
  CalendarClock,
  ChartColumnIncreasing,
  CalendarDays,
  BriefcaseBusiness,
  Settings,
  Sparkles,
  ArrowLeft,
  Menu,
  X
} from "lucide-react";
import { NavLink, useNavigate } from "react-router-dom";

const DashboardSidebar = ({ isMenuOpen, onToggle }) => {
  const navigate = useNavigate();
  const navigationItems = [
    { label: "Overview", icon: LayoutDashboard, id: "overview" },
    { label: "Project Health", icon: Activity, id: "project-health" },
    { label: "Risk Analysis", icon: ShieldAlert, id: "risk-analysis" },
    {
      label: "Predicted Completion",
      icon: CalendarClock,
      id: "predicted-completion"
    },
    {
      label: "Delivery Performance",
      icon: ChartColumnIncreasing,
      id: "delivery-performance"
    },
   {
  label: "Active Alerts",
  icon: CalendarDays,
  id: "upcoming-milestones",
    },
    {
      label: "Project Portfolio",
      icon: BriefcaseBusiness,
      id: "project-portfolio"
    },
    {
      label: "AI Recommendations",
      icon: Sparkles,
      path: "/recommendations",
      id: "ai-recommendations"
    },
    {
      label: "Project Tracker",
      icon: ArrowLeft,
      path: "/dashboard",
      id: "project-tracker"
    }
  ];

  const [activeSection, setActiveSection] = useState("overview");

  const handleNavigation = (item) => {
    if (item.path) {
      navigate(item.path);
      return;
    }

    setActiveSection(item.id);

    document.getElementById(item.id)?.scrollIntoView({
      behavior: "smooth",
      block: "start"
    });
  };

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visibleSections = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);

        if (visibleSections.length > 0) {
          setActiveSection(visibleSections[0].target.id);
        }
      },
      {
        rootMargin: "-15% 0px -65% 0px",
        threshold: [0, 0.25, 0.5, 0.75, 1]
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
    <>
      {/* Hamburger button */}
      <button
        type="button"
        onClick={onToggle}
        aria-label={isMenuOpen ? "Close sidebar" : "Open sidebar"}
        aria-expanded={isMenuOpen}
        className="fixed left-4 top-4 z-[60] rounded-lg bg-[#002D62] p-2.5 text-white shadow-lg"
      >
        {isMenuOpen ? <ArrowLeft size={24} /> : <Menu size={24} />}
      </button>

      <aside
        className={`fixed left-0 top-0 z-40 flex h-screen flex-col border border-gray-200 bg-white p-4 pt-16 shadow-sm transition-all duration-300 ${
          isMenuOpen ? "w-64" : "w-20"
        }`}
      >
        {isMenuOpen && (
          <>
            <h2 className="mb-1 text-base font-semibold text-[#002D62]">
              Intelligence Menu
            </h2>

            <p className="mb-5 text-xs text-gray-500">
              Navigate project insights
            </p>
          </>
        )}

        <nav className="space-y-1">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigation(item)}
                title={!isMenuOpen ? item.label : undefined}
                aria-label={item.label}
                aria-current={isActive ? "location" : undefined}
                className={`flex w-full items-center ${
                  isMenuOpen ? "gap-3 px-3" : "justify-center px-2"
                } rounded-lg py-2.5 text-left text-sm transition-all duration-200 ${
                  isActive
                    ? "bg-[#002D62] font-semibold text-white shadow-sm"
                    : "text-gray-600 hover:bg-blue-50 hover:text-[#002D62]"
                }`}
              >
                <Icon size={20} />

                {isMenuOpen && <span>{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Settings */}
        <div className="mt-auto border-t border-slate-200 pt-4">
          <NavLink
            to="/settings"
            title={!isMenuOpen ? "Settings" : undefined}
            className={({ isActive }) =>
              `flex items-center ${
                isMenuOpen ? "gap-3 px-3" : "justify-center px-2"
              } rounded-lg py-3 text-sm font-medium ${
                isActive
                  ? "bg-blue-50 text-blue-700"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`
            }
          >
            <Settings size={20} />
            {isMenuOpen && <span>Settings</span>}
          </NavLink>
        </div>
      </aside>
    </>
  );
};

export default DashboardSidebar;
