import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";

const ORIGINAL_PROJECTS = [
  {
    slug: "client-portal",
    name: "Client Portal",
    owner: "Globex Corporation",
    status: "Complete",
    sprint: "Sprint 4 - Current",
    progress: 49,
  },
  {
    slug: "internal-dashboard",
    name: "Internal Dashboard",
    owner: "Soylent Corp",
    status: "Draft",
    sprint: "Sprint 4 - Current",
    progress: 27,
  },
  {
    slug: "mobile-app-v2",
    name: "Mobile App V2",
    owner: "Initech",
    status: "Active",
    sprint: "Sprint 4 - Current",
    progress: 55,
  },
  {
    slug: "website-redesign",
    name: "Website Redesign",
    owner: "Soylent Corp",
    status: "Active",
    sprint: "Sprint 4 - Current",
    progress: 24,
  },
];

const DEFAULT_SPRINTS = [
  "Sprint 24 · 16–29 Nov",
];

const getCurrentReportingPeriod = () =>
  new Date().toLocaleString("en-GB", { month: "long", year: "numeric" });

const startsWithQuery = (value, query) => {
  if (!value || !query) return false;
  const text = String(value).trim().toLowerCase();
  if (!text) return false;

  if (text.startsWith(query)) return true;

  return text
    .split(/[\s\-_/#]+/)
    .filter(Boolean)
    .some((part) => part.startsWith(query));
};

const DashboardFilters = ({
  projects,
  selectedProject,
  onProjectChange,
  projectRouteBase = "/projects",
  sprints = DEFAULT_SPRINTS,
  selectedSprint,
  onSprintChange,
  searchQuery,
  onSearchChange,
  reportingPeriod,
  badgeText = "ILLUSTRATIVE DATA",
  onNavigate,
}) => {
  const [internalProject, setInternalProject] = useState(
    selectedProject ?? "All Projects"
  );
  const [internalSprint, setInternalSprint] = useState(
    selectedSprint ?? sprints[0] ?? "Sprint 24 · 16–29 Nov"
  );
  const [internalSearch, setInternalSearch] = useState(searchQuery ?? "");
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);

  const activeProject = selectedProject ?? internalProject;
  const activeSprint = selectedSprint ?? internalSprint;
  const activeSearch = searchQuery ?? internalSearch;
  const activePeriod = reportingPeriod ?? getCurrentReportingPeriod();

  const normalizedProjects = useMemo(() => {
    const source =
      Array.isArray(projects) && projects.length > 0
        ? projects
        : ORIGINAL_PROJECTS;

    return source.map((item, idx) => {
      const fallbackName = `Project ${idx + 1}`;
      const rawName =
        typeof item === "string"
          ? item
          : item.name ?? item.projectName ?? item.title ?? fallbackName;
      const derivedSlug = rawName.toLowerCase().replace(/\s+/g, "-");

      return typeof item === "string"
        ? {
            id: derivedSlug,
            slug: derivedSlug,
            name: item,
            owner: "",
            status: "",
            sprint: "",
            progress: null,
            path: "",
          }
        : {
            id: String(item.id ?? item._id ?? item.slug ?? derivedSlug),
            slug: item.slug ?? item.id ?? derivedSlug,
            name: rawName,
            owner: item.owner?.name ?? item.owner ?? item.client ?? "",
            status: item.status ?? "",
            sprint: item.sprint ?? "",
            progress: item.progress ?? null,
            path: item.path ?? item.href ?? "",
          };
    });
  }, [projects]);

  const availableSprints =
    Array.isArray(sprints) && sprints.length > 0 ? sprints : DEFAULT_SPRINTS;

  const matchingResults = useMemo(() => {
    const q = activeSearch.trim().toLowerCase();
    if (!q) return [];
    return normalizedProjects.filter(
      (p) =>
        startsWithQuery(p.name, q) ||
        startsWithQuery(p.owner, q) ||
        startsWithQuery(p.id, q) ||
        startsWithQuery(p.slug, q)
    );
  }, [activeSearch, normalizedProjects]);

  const navigateToProject = (projectValue) => {
    if (!projectValue || projectValue === "All Projects") return;

    const matched = normalizedProjects.find(
      (p) =>
        String(p.id) === String(projectValue) ||
        String(p.slug) === String(projectValue) ||
        p.name.toLowerCase() === String(projectValue).toLowerCase()
    );

    let targetPath = "";
    if (matched?.path) {
      const clean = matched.path.startsWith("#")
        ? matched.path.slice(1)
        : matched.path;
      targetPath = clean.startsWith("/") ? clean : `/${clean}`;
    } else {
      const cleanBase = projectRouteBase.startsWith("/")
        ? projectRouteBase.replace(/\/+$/, "")
        : `/${projectRouteBase.replace(/\/+$/, "")}`;
      const routeKey = matched?.slug || projectValue;
      targetPath = `${cleanBase}/${encodeURIComponent(routeKey)}`;
    }

    onNavigate?.(targetPath, matched || null);

    window.dispatchEvent(
      new CustomEvent("gimsoi-navigate", {
        detail: {
          path: targetPath,
          tab: "projects",
          project: matched || { id: projectValue, slug: projectValue },
        },
      })
    );

    if (window.location.hash.startsWith("#/")) {
      const nextHash = `#${targetPath}`;
      if (window.location.hash !== nextHash) {
        window.location.hash = nextHash;
      } else {
        window.dispatchEvent(new HashChangeEvent("hashchange"));
      }
      return;
    }

    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
      window.dispatchEvent(new PopStateEvent("popstate"));
    }
  };

  const handleProjectSelect = (value) => {
    setInternalProject(value);
    onProjectChange?.(value);
    if (value !== "All Projects") {
      navigateToProject(value);
    }
  };

  const handleSprintSelect = (value) => {
    setInternalSprint(value);
    onSprintChange?.(value);
  };

  const handleSearchInput = (value) => {
    setInternalSearch(value);
    setShowSearchDropdown(true);
    onSearchChange?.(value);
  };

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
        {/* Project Dropdown */}
        <div>
          <label htmlFor="project-filter" className="sr-only">
            Project scope
          </label>
          <select
            id="project-filter"
            value={activeProject}
            onChange={(e) => handleProjectSelect(e.target.value)}
            className="h-10 min-w-[180px] rounded-lg border border-slate-200/80 bg-white px-3.5 text-sm font-medium text-slate-800 shadow-2xs focus:border-blue-500 focus:outline-none"
          >
            <option value="All Projects">All Projects</option>
            {normalizedProjects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>

        {/* Sprint Dropdown */}
        <div>
          <label htmlFor="sprint-filter" className="sr-only">
            Sprint period
          </label>
          <select
            id="sprint-filter"
            value={activeSprint}
            onChange={(e) => handleSprintSelect(e.target.value)}
            className="h-10 min-w-[190px] rounded-lg border border-slate-200/80 bg-white px-3.5 text-sm font-medium text-slate-800 shadow-2xs focus:border-blue-500 focus:outline-none"
          >
            {availableSprints.map((sprint) => (
              <option key={sprint} value={sprint}>
                {sprint}
              </option>
            ))}
          </select>
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-80">
          <Search
            size={15}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={activeSearch}
            onFocus={() => setShowSearchDropdown(true)}
            onBlur={() => setTimeout(() => setShowSearchDropdown(false), 150)}
            onChange={(e) => handleSearchInput(e.target.value)}
            placeholder="Search projects, owners or project IDs"
            aria-label="Search projects, owners or project IDs"
            className="h-10 w-full rounded-lg border border-slate-200/80 bg-white pl-9 pr-8 text-sm text-slate-800 placeholder:text-slate-400 shadow-2xs focus:border-blue-500 focus:outline-none"
          />
          {activeSearch && (
            <button
              type="button"
              onClick={() => handleSearchInput("")}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={14} />
            </button>
          )}

          {showSearchDropdown && activeSearch.trim() !== "" && (
            <div className="absolute left-0 right-0 z-20 mt-1 max-h-60 overflow-y-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
              {matchingResults.length > 0 ? (
                matchingResults.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onMouseDown={() => {
                      handleSearchInput(item.name);
                      setShowSearchDropdown(false);
                      handleProjectSelect(item.id);
                    }}
                    className="flex w-full items-center justify-between px-3.5 py-2 text-left text-sm hover:bg-slate-50"
                  >
                    <div>
                      <p className="font-medium text-slate-800">{item.name}</p>
                      <p className="text-xs text-slate-500">
                        {[item.owner, item.status, item.sprint]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    {item.progress !== null && (
                      <span className="text-xs font-medium text-slate-500">
                        {item.progress}%
                      </span>
                    )}
                  </button>
                ))
              ) : (
                <p className="px-3.5 py-2.5 text-xs text-slate-500">
                  Not found
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Auto Reporting Period & Badge */}
      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <div className="text-left sm:text-right">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            REPORTING PERIOD
          </p>
          <p className="text-xs font-semibold text-slate-800">
            {activePeriod}
          </p>
        </div>

        <span className="rounded-full bg-blue-100/70 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-700">
          {badgeText}
        </span>
      </div>
    </div>
  );
};

export default DashboardFilters;