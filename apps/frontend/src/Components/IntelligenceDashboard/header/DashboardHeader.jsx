import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, CheckCheck, LogOut, Settings, User, ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";

const EMPTY_NOTIFICATIONS = [];
const formatLastUpdated = (date = new Date()) => {
  const day = date.getDate();
  const month = date.toLocaleString("en-GB", { month: "short" });
  const year = date.getFullYear();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `Last updated ${day} ${month} ${year}, ${hours}:${minutes}`;
};

const DashboardHeader = ({
  title = "GIMSOI Project Tracker – Executive Dashboard",
  subtitle = "Portfolio oversight. Confident decisions.",
  lastUpdated,
  notifications = EMPTY_NOTIFICATIONS,
  hasUnreadNotifications,
  onNotificationClick,
  onMarkAllRead,
  user = { name: "Nteboheng Mosikidi", role: "Executive View", initials: "NM" },
  profilePath = "/profile",
  settingsPath = "/settings",
  signOutPath = "/login",
  onProfileClick,
  onSettingsClick,
  onSignOut,
  onNavigate,
}) => {
  const [timestamp, setTimestamp] = useState(
    () => lastUpdated || formatLastUpdated(new Date())
  );
  const [items, setItems] = useState(
    Array.isArray(notifications) ? notifications : []
  );
  const [openMenu, setOpenMenu] = useState(null); // "notifications" | "profile" | null
  const controlsRef = useRef(null);

  useEffect(() => {
    setItems(Array.isArray(notifications) ? notifications : []);
  }, [notifications]);

  useEffect(() => {
    if (lastUpdated) {
      setTimestamp(lastUpdated);
      return;
    }
    setTimestamp(formatLastUpdated(new Date()));
    const interval = setInterval(() => {
      setTimestamp(formatLastUpdated(new Date()));
    }, 60_000);
    return () => clearInterval(interval);
  }, [lastUpdated]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (controlsRef.current && !controlsRef.current.contains(e.target)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const unreadCount = useMemo(
    () => items.filter((n) => n.unread || n.isRead === false).length,
    [items]
  );

  // Shows the indicator dot only when real notifications exist
  const hasNotifications =
    typeof hasUnreadNotifications === "boolean"
      ? hasUnreadNotifications
      : unreadCount > 0 || items.length > 0;

  const handleBellClick = (e) => {
    e.stopPropagation();
    setOpenMenu((prev) => (prev === "notifications" ? null : "notifications"));
    onNotificationClick?.();
  };

  const handleMarkAllRead = () => {
    setItems((prev) =>
      prev.map((n) => ({ ...n, unread: false, isRead: true }))
    );
    onMarkAllRead?.();
  };

  const handleProfileButtonClick = (e) => {
    e.stopPropagation();
    setOpenMenu((prev) => (prev === "profile" ? null : "profile"));
  };

  const navigateTo = (path) => {
    setOpenMenu(null);
    const clean = String(path || "").replace(/^#/, "");
    const normalizedPath = clean.startsWith("/") ? clean : `/${clean}`;
    onNavigate?.(normalizedPath);
    const nextHash = `#${normalizedPath}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    } else {
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    }
  };

  const handleViewProfile = (e) => {
    e.stopPropagation();
    onProfileClick?.();
    navigateTo(profilePath);
  };

  const handleOpenSettings = (e) => {
    e.stopPropagation();
    onSettingsClick?.();
    navigateTo(settingsPath);
  };

  const handleSignOutAction = (e) => {
    e.stopPropagation();
    onSignOut?.();
    navigateTo(signOutPath);
  };

  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

       <Link
    to="/dashboard"
    className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#002D62]/20 bg-white px-4 py-2 text-sm font-medium text-[#002D62] shadow-sm transition hover:bg-blue-50"
>
    <ArrowLeft size={16} />
    Back to Project Tracker
</Link>
      <div>
        <h1 className="text-xl font-bold tracking-tight text-[#002D62] sm:text-2xl">
          {title}
        </h1>
        <p className="mt-1 text-xs text-slate-500 sm:text-sm">{subtitle}</p>
      </div>

      <div
        ref={controlsRef}
        className="relative flex items-center gap-3 self-end sm:self-center"
      >
        <span className="text-xs text-slate-500">{timestamp}</span>

        {/* Notification Bell */}
        <div className="relative">
          <button
            type="button"
            onClick={handleBellClick}
            aria-label="Notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200/80 bg-white text-slate-700 shadow-2xs transition hover:bg-slate-50"
          >
            <Bell size={16} />
            {hasNotifications && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-blue-600" />
            )}
          </button>

          {openMenu === "notifications" && (
            <div className="absolute right-0 z-30 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="text-xs font-semibold text-slate-800">
                  Notifications{unreadCount > 0 ? ` (${unreadCount})` : ""}
                </span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline"
                  >
                    <CheckCheck size={13} />
                    Mark all read
                  </button>
                )}
              </div>

              <div className="mt-2 max-h-60 divide-y divide-slate-100 overflow-y-auto">
                {items.length > 0 ? (
                  items.map((item, idx) => {
                    const isUnread = item.unread || item.isRead === false;
                    return (
                      <button
                        key={item.id ?? item._id ?? idx}
                        type="button"
                        onClick={() => {
                          setItems((prev) =>
                            prev.map((n, i) =>
                              (item.id ? n.id === item.id : i === idx)
                                ? { ...n, unread: false, isRead: true }
                                : n
                            )
                          );
                          if (item.link || item.path) {
                            navigateTo(item.link || item.path);
                          }
                        }}
                        className={`flex w-full flex-col gap-0.5 rounded-lg px-2.5 py-2 text-left transition hover:bg-slate-50 ${
                          isUnread ? "bg-blue-50/50" : ""
                        }`}
                      >
                        <span className="text-xs font-medium text-slate-800">
                          {item.title ?? item.message ?? "Notification"}
                        </span>
                        {(item.time || item.createdAt) && (
                          <span className="text-[11px] text-slate-400">
                            {item.time ?? item.createdAt}
                          </span>
                        )}
                      </button>
                    );
                  })
                ) : (
                  <p className="py-4 text-center text-xs text-slate-500">
                    Not found
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Button + Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={handleProfileButtonClick}
            aria-label="Profile"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0A2540] text-xs font-semibold text-white transition hover:opacity-95"
          >
            {user?.initials || <User size={16} />}
          </button>

          {openMenu === "profile" && (
            <div className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
              <div className="border-b border-slate-100 px-3 py-2">
                <p className="text-xs font-semibold text-slate-800">
                  {user?.name || "User"}
                </p>
                <p className="text-[11px] text-slate-500">
                  {user?.role || "Member"}
                </p>
              </div>

              <div className="mt-1 flex flex-col">
                <button
                  type="button"
                  onClick={handleViewProfile}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <User size={14} />
                  View Profile
                </button>
                <button
                  type="button"
                  onClick={handleOpenSettings}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Settings size={14} />
                  Settings
                </button>
                <button
                  type="button"
                  onClick={handleSignOutAction}
                  className="flex items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <LogOut size={14} />
                  Sign out
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default DashboardHeader;