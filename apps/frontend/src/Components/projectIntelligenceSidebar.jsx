import {
  LayoutDashboard,
  FolderKanban,
  CheckSquare,
  Milestone,
  Users,
  FileText,
  Bell,
  Settings,
  Building2
} from "lucide-react";

import { NavLink } from "react-router-dom";

const navigation = [
  { name: "Dashboard", path: "/executive-dashboard", icon: LayoutDashboard },
  { name: "Projects", path: "/projects", icon: FolderKanban },
  { name: "Tasks", path: "/tasks", icon: CheckSquare },
  { name: "Milestones", path: "/milestones", icon: Milestone },
  { name: "Resources", path: "/resources", icon: Users },
  { name: "Reports", path: "/reports", icon: FileText },
  { name: "Alerts", path: "/alerts", icon: Bell, badge: 3 }
];

export default function ProjectIntelligenceSidebar() {
  return (
    <aside className="flex h-screen w-64 flex-col border-r border-slate-200 bg-white px-4 py-6">
      {/* Branding */}
      <div className="mb-10 px-3">
        <h1 className="text-xl font-bold tracking-wide text-slate-900">
          GIMSOI
        </h1>
        <p className="mt-1 text-xs font-medium uppercase tracking-[0.2em] text-slate-500">
          Project Intelligence
        </p>
      </div>

      {/* Main navigation */}
      <nav className="flex-1 space-y-2">
        {navigation.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.name}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-lg px-3 py-3 text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-blue-50 text-blue-700"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`
              }
            >
              <span className="flex items-center gap-3">
                <Icon size={19} />
                {item.name}
              </span>

              {item.badge && (
                <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-600">
                  {item.badge}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Settings */}
      <div className="mb-5 border-t border-slate-200 pt-4">
        <NavLink
          to="/settings"
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium ${
              isActive
                ? "bg-blue-50 text-blue-700"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`
          }
        >
          <Settings size={19} />
          Settings
        </NavLink>
      </div>

      {/* Workspace footer */}
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center gap-3">
          <div className="rounded-lg bg-blue-100 p-2 text-blue-700">
            <Building2 size={20} />
          </div>

          <div>
            <p className="text-sm font-semibold text-slate-900">GIMSOI</p>
            <p className="text-xs text-slate-500">PMO · Enterprise workspace</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
