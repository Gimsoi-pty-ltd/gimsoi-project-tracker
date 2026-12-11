
import {
  ArrowRight,
  Clock3,
  Layers3,
} from "lucide-react";
import { Link } from "react-router-dom";

const ProjectPortfolio = ({
  title,
  subtitle,
  description,
  ctaLabel="View all",
  ctaPath="/projects",
  portfolios,
  columns,
  summaryPills,
  emptyTitle,
  emptyDescription,
  statusBadge,
  footerLabel,
  footerStatus,
}) => {
  const items = Array.isArray(portfolios) ? portfolios : [];
  const hasPortfolios = items.length > 0;
  const tableColumns = Array.isArray(columns) ? columns : [];

  return (
    <section className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-1 hover:shadow-md">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            {title && (
              <h2 className="text-base font-semibold text-[#002D62]">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-1 text-xs text-gray-500">{subtitle}</p>
            )}
          </div>

          {description && (
            <p className="mt-3 text-sm text-gray-500">{description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {Array.isArray(summaryPills) &&
            summaryPills.map((pill, idx) => (
              <span
                key={pill.id ?? idx}
                className={`rounded-full px-3 py-1 text-xs font-medium ${pill.badgeClass || "bg-gray-100 text-gray-700"}`}
              >
                {pill.label}
              </span>
            ))}

          {ctaLabel && ctaPath && (
            <Link
              to={ctaPath}
              className="ml-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#002D62] transition hover:text-[#003B80]"
            >
              {ctaLabel}
              <ArrowRight size={15} />
            </Link>
          )}
        </div>
      </div>

      {/* Portfolio overview */}
       {hasPortfolios ? (
        <div className="mt-5 flex-1 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left">
            {tableColumns.length > 0 && (
              <thead>
                <tr className="border-y border-gray-100 bg-slate-50/70 text-[11px] font-semibold tracking-wider text-gray-400 uppercase">
                  {tableColumns.map((col, colIdx) => (
                    <th
                      key={col.key ?? colIdx}
                      className={`px-3 py-2.5 ${col.headerClass || ""}`}
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
            )}

            <tbody className="divide-y divide-gray-100 text-sm">
              {items.map((row, rowIdx) => (
                <tr
                  key={row.id ?? rowIdx}
                  className="transition-colors hover:bg-slate-50/60"
                >
                  {tableColumns.map((col, colIdx) => {
                    const value = col.key ? row[col.key] : undefined;

                    if (typeof col.render === "function") {
                      return (
                        <td
                          key={col.key ?? colIdx}
                          className={`px-3 py-3.5 ${col.cellClass || ""}`}
                        >
                          {col.render(row, value)}
                        </td>
                      );
                    }

                    return (
                      <td
                        key={col.key ?? colIdx}
                        className={`px-3 py-3.5 ${col.cellClass || ""}`}
                      >
                        {value}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-5 flex min-h-40 flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-gray-300 bg-gray-50 px-4 py-6 text-center">
          <div className="mb-3 rounded-full bg-blue-50 p-4 text-[#002D62]">
            <Layers3 size={28} />
          </div>
          {emptyTitle && (
            <h3 className="text-sm font-semibold text-gray-700">
              {emptyTitle}
            </h3>
          )}

          {emptyDescription && (
            <p className="mt-2 max-w-md text-xs leading-5 text-gray-500">
              {emptyDescription}
            </p>
          )}

          {statusBadge && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700">
              <Clock3 size={14} />
              {statusBadge}
            </div>
          )}
        </div>
      )}

      {/* Footer */}
      {(footerLabel || footerStatus) && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-3">
          {footerLabel && (
            <span className="text-xs font-medium text-gray-400">
              {footerLabel}
            </span>
          )}
          {footerStatus && (
            <span className="text-xs text-gray-500">{footerStatus}</span>
          )}
        </div>
      )}
    </section>
  );
};

export default ProjectPortfolio;
