import React from "react";
import { ChevronDown, RotateCcw, RefreshCw, FileSpreadsheet, Filter } from "lucide-react";
import { ACADEMIC_YEAR_OPTIONS, DEFAULT_FILTERS } from "./analyticsUtils";

export default function AnalyticsFilterToolbar({
  filters,
  departments,
  companies,
  isLoading,
  isRefreshing,
  validationError,
  scopeSummary,
  onFilterChange,
  onResetFilters,
  onRefresh,
  onOpenReports,
}) {
  const hasCustomFilters =
    filters.academicYear !== DEFAULT_FILTERS.academicYear ||
    filters.departmentId !== DEFAULT_FILTERS.departmentId ||
    filters.companyId !== DEFAULT_FILTERS.companyId ||
    filters.fromYear !== DEFAULT_FILTERS.fromYear ||
    filters.toYear !== DEFAULT_FILTERS.toYear;

  return (
    <section className="bg-white border border-[#E5E7EB] rounded p-3 sm:p-4 space-y-2.5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-2 flex-wrap flex-1 min-w-[260px]">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-500 mr-1">
            <Filter className="w-3.5 h-3.5 text-gray-400" />
            <span>Filter Analytics</span>
          </span>

          {/* Season (academicYear) */}
          <div className="relative">
            <select
              aria-label="Academic Season"
              value={filters.academicYear}
              onChange={(e) => onFilterChange("academicYear", e.target.value)}
              className="appearance-none bg-white border border-gray-300 rounded pl-2.5 pr-7 py-1.5 text-xs font-medium text-gray-800 focus:outline-none focus:border-[#111827] cursor-pointer hover:border-gray-400 transition-colors"
            >
              {ACADEMIC_YEAR_OPTIONS.map((ay) => (
                <option key={ay} value={ay}>
                  Season: {ay}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Department */}
          <div className="relative">
            <select
              aria-label="Department Filter"
              value={filters.departmentId}
              onChange={(e) => onFilterChange("departmentId", e.target.value)}
              className="appearance-none bg-white border border-gray-300 rounded pl-2.5 pr-7 py-1.5 text-xs font-medium text-gray-800 focus:outline-none focus:border-[#111827] cursor-pointer hover:border-gray-400 transition-colors max-w-[220px]"
            >
              <option value="">Department: All Branches</option>
              {departments.map((dept) => (
                <option key={dept.id} value={String(dept.id)}>
                  {dept.code ? `${dept.code} — ${dept.name}` : dept.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Company */}
          <div className="relative">
            <select
              aria-label="Company Filter"
              value={filters.companyId}
              onChange={(e) => onFilterChange("companyId", e.target.value)}
              className="appearance-none bg-white border border-gray-300 rounded pl-2.5 pr-7 py-1.5 text-xs font-medium text-gray-800 focus:outline-none focus:border-[#111827] cursor-pointer hover:border-gray-400 transition-colors max-w-[210px]"
            >
              <option value="">Company: All Recruiters</option>
              {companies.map((company) => (
                <option key={company.id} value={String(company.id)}>
                  {company.name}
                </option>
              ))}
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>

          {/* Year Range (fromYear -> toYear) */}
          <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-gray-300 rounded px-2 py-1">
            <span className="text-[11px] font-medium text-gray-500">Years:</span>
            <select
              aria-label="From Academic Year"
              value={filters.fromYear}
              onChange={(e) => onFilterChange("fromYear", e.target.value)}
              className="bg-transparent text-xs font-semibold text-gray-800 focus:outline-none cursor-pointer tabular-nums"
            >
              {ACADEMIC_YEAR_OPTIONS.map((ay) => (
                <option key={ay} value={ay}>
                  {ay}
                </option>
              ))}
            </select>
            <span className="text-xs text-gray-400">→</span>
            <select
              aria-label="To Academic Year"
              value={filters.toYear}
              onChange={(e) => onFilterChange("toYear", e.target.value)}
              className="bg-transparent text-xs font-semibold text-gray-800 focus:outline-none cursor-pointer tabular-nums"
            >
              {ACADEMIC_YEAR_OPTIONS.map((ay) => (
                <option key={ay} value={ay}>
                  {ay}
                </option>
              ))}
            </select>
          </div>

          {/* Reset Filters */}
          {hasCustomFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-[#111827] px-2.5 py-1.5 rounded border border-gray-200 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3 text-gray-500" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 ml-auto flex-wrap">
          {scopeSummary && (
            <span className="text-[11px] font-medium text-gray-500 bg-slate-50 border border-[#E5E7EB] rounded px-2.5 py-1 hidden xl:inline-block">
              {scopeSummary}
            </span>
          )}

          {onOpenReports && (
            <button
              type="button"
              onClick={onOpenReports}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#E5E7EB] bg-white hover:bg-gray-50 text-xs font-semibold text-[#111827] transition-colors cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-gray-600" />
              <span>Report Builder</span>
            </button>
          )}

          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading || isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#FECC00] hover:bg-[#E5B800] disabled:opacity-60 disabled:cursor-not-allowed text-[#111827] text-xs font-bold transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
            <span>{isRefreshing ? "Refreshing..." : "Refresh Analytics"}</span>
          </button>
        </div>
      </div>

      {/* Mobile / Tablet scope summary */}
      {scopeSummary && (
        <div className="xl:hidden text-[11px] font-medium text-gray-500">
          {scopeSummary}
        </div>
      )}

      {/* Inline 400 / Filter Validation Notice */}
      {validationError && (
        <div
          role="alert"
          className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 font-medium"
        >
          {validationError}
        </div>
      )}
    </section>
  );
}
