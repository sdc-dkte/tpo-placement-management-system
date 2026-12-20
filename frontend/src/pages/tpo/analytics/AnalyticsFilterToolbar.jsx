import { RefreshCw, RotateCcw } from "lucide-react";
import { ConsoleButton, ConsoleFilterPanel } from "../../../components/console/ConsoleUI";
import { ACADEMIC_YEAR_OPTIONS, DEFAULT_FILTERS } from "./analyticsUtils";

export default function AnalyticsFilterToolbar({ filters, departments, companies, isLoading, isRefreshing, validationError, scopeSummary, onFilterChange, onResetFilters, onRefresh }) {
  const activeCount = Object.keys(DEFAULT_FILTERS).filter(key => filters[key] !== DEFAULT_FILTERS[key]).length;
  return <section className="console-section p-3 sm:p-4 space-y-3" aria-label="Analytics filters">
    <div className="console-filter-controls items-start">
      <label className="w-full sm:w-auto text-xs font-medium text-gray-600">Academic year
        <select aria-label="Academic Season" className="console-select block mt-1 w-full" value={filters.academicYear} onChange={event => onFilterChange("academicYear", event.target.value)}>{ACADEMIC_YEAR_OPTIONS.map(year => <option key={year}>{year}</option>)}</select>
      </label>
      <ConsoleFilterPanel activeCount={activeCount}>
        <label className="text-xs font-medium text-gray-600 min-w-0">Department<select aria-label="Department Filter" className="console-select block mt-1 w-full sm:max-w-[220px]" value={filters.departmentId} onChange={event => onFilterChange("departmentId", event.target.value)}><option value="">All branches</option>{departments.map(dept => <option key={dept.id} value={dept.id}>{dept.code || dept.name}</option>)}</select></label>
        <label className="text-xs font-medium text-gray-600 min-w-0">Company<select aria-label="Company Filter" className="console-select block mt-1 w-full sm:max-w-[210px]" value={filters.companyId} onChange={event => onFilterChange("companyId", event.target.value)}><option value="">All recruiters</option>{companies.map(company => <option key={company.id} value={company.id}>{company.name}</option>)}</select></label>
        {[["fromYear", "Trend from", "From Academic Year"], ["toYear", "Trend to", "To Academic Year"]].map(([key, label, aria]) => <label key={key} className="text-xs font-medium text-gray-600">{label}<select aria-label={aria} className="console-select block w-full mt-1 tabular-nums" value={filters[key]} onChange={event => onFilterChange(key, event.target.value)}>{ACADEMIC_YEAR_OPTIONS.map(year => <option key={year}>{year}</option>)}</select></label>)}
      </ConsoleFilterPanel>
      {activeCount > 0 && <ConsoleButton variant="quiet" onClick={onResetFilters}><RotateCcw className="h-4 w-4" />Reset filters</ConsoleButton>}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-xs text-gray-500">{scopeSummary}</p>
      <ConsoleButton onClick={onRefresh} disabled={isLoading || isRefreshing}><RefreshCw className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`} />{isRefreshing ? "Refreshing…" : "Refresh analytics"}</ConsoleButton>
    </div>
    {validationError && <p role="alert" className="rounded border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{validationError}</p>}
  </section>;
}
