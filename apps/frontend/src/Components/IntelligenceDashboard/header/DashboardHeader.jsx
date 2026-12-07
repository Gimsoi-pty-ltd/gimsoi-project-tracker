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

const getInitials = (name) => {
  if (!name || typeof name !== "string") return "";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const normalizeUser = (raw) => {
  if (!raw || typeof raw !== "object") return null;
  const source = raw.user || raw.employee || raw.profile || raw.data || raw;
  const fullName =
    source.name ||
    source.fullName ||
    source.full_name ||
    source.displayName ||
    [source.firstName || source.first_name, source.lastName || source.last_name]
      .filter(Boolean)
      .join(" ") ||
    source.username ||
    (typeof source.email === "string" ? source.email.split("@")[0] : "");

  if (!fullName) return null;

  return {
    name: fullName,
    role: source.role || source.title || source.position || "Member",
    initials: source.initials || getInitials(fullName),
  };
};

const resolveStoredUser = () => {
  if (typeof window === "undefined") return null;
  const candidateKeys = [
    "user",
    "currentUser",
    "authUser",
    "loggedInUser",
    "employee",
    "profile",
    "gimsoi_user",
    "gimsoiUser",
  ];

  for (const storage of [window.localStorage, window.sessionStorage]) {
    if (!storage) continue;
    for (const key of candidateKeys) {
      try {
        const raw = storage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const normalized = normalizeUser(parsed);
        if (normalized) return normalized;
      } catch {
        // Ignore non-JSON storage entries
      }
    }

    try {
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (!key) continue;
        const raw = storage.getItem(key);
        if (!raw || !raw.startsWith("{")) continue;
        const parsed = JSON.parse(raw);
        const normalized = normalizeUser(parsed);
        if (normalized) return normalized;
      }
    } catch {
      // Ignore storage access errors
    }
  }

  return null;
};

const DashboardHeader = ({
  title = "GIMSOI Project Tracker – Executive Dashboard",
  subtitle = "Portfolio oversight. Confident decisions.",
  lastUpdated,
  notifications = EMPTY_NOTIFICATIONS,
  hasUnreadNotifications,
  onNotificationClick,
  onMarkAllRead,
  user,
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
  const [storedUser, setStoredUser] = useState(() => resolveStoredUser());
  const controlsRef = useRef(null);

  useEffect(() => {
    const syncUser = () => setStoredUser(resolveStoredUser());
    syncUser();
    window.addEventListener("storage", syncUser);
    window.addEventListener("focus", syncUser);
    return () => {
      window.removeEventListener("storage", syncUser);
      window.removeEventListener("focus", syncUser);
    };
  }, []);

  const activeUser = useMemo(() => {
    const fromProp = normalizeUser(user);
    if (fromProp) return fromProp;
    if (storedUser) return storedUser;
    return { name: "User", role: "Member", initials: "" };
  }, [user, storedUser]);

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

  const emitNavigation = (path, actionType) => {
    setOpenMenu(null);
    const clean = String(path || "").replace(/^#/, "");
    const normalizedPath = clean.startsWith("/") ? clean : `/${clean}`;

    onNavigate?.(normalizedPath);

    window.dispatchEvent(
      new CustomEvent("gimsoi-navigate", {
        detail: { path: normalizedPath, action: actionType },
      })
    );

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
    emitNavigation(profilePath, "profile");
  };

  const handleOpenSettings = (e) => {
    e.stopPropagation();
    onSettingsClick?.();
    emitNavigation(settingsPath, "settings");
  };

  const handleSignOutAction = (e) => {
    e.stopPropagation();
    onSignOut?.();
    emitNavigation(signOutPath, "signOut");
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

              <div className="mt-2 max-h-56 divide-y divide-slate-100 overflow-y-scroll pr-1 [scrollbar-width:thin] [scrollbar-color:#16a34a_#f1f5f9] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:rounded-full [&::-webkit-scrollbar-track]:bg-slate-100 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-emerald-600 hover:[&::-webkit-scrollbar-thumb]:bg-emerald-700">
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
                            emitNavigation(item.link || item.path, "notification");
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
            {activeUser?.initials || <User size={16} />}
          </button>

          {openMenu === "profile" && (
            <div className="absolute right-0 z-30 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
              <div className="border-b border-slate-100 px-3 py-2">
                <p className="text-xs font-semibold text-slate-800">
                  {activeUser?.name || "User"}
                </p>
                <p className="text-[11px] text-slate-500">
                  {activeUser?.role || "Member"}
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