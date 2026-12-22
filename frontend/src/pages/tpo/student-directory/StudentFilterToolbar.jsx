import React from "react";
import { ConsoleButton, ConsoleFilterPanel, ConsoleSearch } from "../../../components/console/ConsoleUI";
import { RotateCcw, ChevronDown } from "lucide-react";

export default function StudentFilterToolbar({
  searchQuery,
  onSearchChange,
  cgpaFilter,
  onCgpaFilterChange,
  backlogFilter,
  onBacklogFilterChange,
  statusFilter,
  onStatusFilterChange,
  activeFilter = "ACTIVE",
  onActiveFilterChange,
  graduationYearFilter = "ALL",
  onGraduationYearFilterChange,
  onClearFilters,
  totalCount,
  visibleCount,
}) {
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    cgpaFilter !== "ALL" ||
    backlogFilter !== "ALL" ||
    statusFilter !== "ALL" ||
    activeFilter !== "ACTIVE" ||
    graduationYearFilter !== "ALL";

  const activeCount = [cgpaFilter !== "ALL", backlogFilter !== "ALL", statusFilter !== "ALL", activeFilter !== "ACTIVE", graduationYearFilter !== "ALL"].filter(Boolean).length;
  return (
    <div className="console-filter-controls">
      <ConsoleSearch label="Search students" value={searchQuery} onChange={onSearchChange} placeholder="Search name or PRN…" />
      <ConsoleFilterPanel activeCount={activeCount}>
        <div className="relative">
          <select
            value={cgpaFilter}
            onChange={(e) => onCgpaFilterChange(e.target.value)}
            aria-label="Filter by CGPA"
            className="console-select appearance-none w-full pr-8"
          >
            <option value="ALL">CGPA: All Aggregates</option>
            <option value="9.0">CGPA: ≥ 9.0</option>
            <option value="8.0">CGPA: ≥ 8.0</option>
            <option value="7.0">CGPA: ≥ 7.0</option>
            <option value="6.0">CGPA: ≥ 6.0</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        <div className="relative">
          <select
            value={backlogFilter}
            onChange={(e) => onBacklogFilterChange(e.target.value)}
            aria-label="Filter by Backlogs"
            className="console-select appearance-none w-full pr-8"
          >
            <option value="ALL">Backlogs: All</option>
            <option value="ZERO">Backlogs: 0 Active</option>
            <option value="HAS_BACKLOGS">Backlogs: 1+ Active</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        <div className="relative">
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            aria-label="Filter by Placement Status"
            className="console-select appearance-none w-full pr-8"
          >
            <option value="ALL">Status: All</option>
            <option value="PLACED">Status: Placed / Confirmed</option>
            <option value="SELECTED">Status: Selected</option>
            <option value="OFFER_ACCEPTED">Status: Offer Accepted</option>
            <option value="OFFER_DECLINED">Status: Offer Declined</option>
            <option value="UNPLACED">Status: Unplaced</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {onGraduationYearFilterChange && (
          <div className="relative">
            <select
              value={graduationYearFilter}
              onChange={(e) => onGraduationYearFilterChange(e.target.value)}
              aria-label="Filter by Graduation Year"
              className="console-select appearance-none w-full pr-8"
            >
              <option value="ALL">Batch: All Years</option>
              <option value="2025">Batch: 2025</option>
              <option value="2026">Batch: 2026</option>
              <option value="2027">Batch: 2027</option>
              <option value="2028">Batch: 2028</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        )}

        {onActiveFilterChange && (
          <div className="relative">
            <select
              value={activeFilter}
              onChange={(e) => onActiveFilterChange(e.target.value)}
              aria-label="Filter by Account Status"
              className="console-select appearance-none w-full pr-8"
            >
              <option value="ACTIVE">Account: Active</option>
              <option value="INACTIVE">Account: Inactive</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        )}

      </ConsoleFilterPanel>
      <div className="flex w-full sm:w-auto items-center justify-between gap-3">
        {hasActiveFilters && <ConsoleButton variant="quiet" onClick={onClearFilters}><RotateCcw className="h-4 w-4" />Clear filters</ConsoleButton>}
        <p className="text-xs text-gray-500 tabular-nums">
          {activeFilter === "INACTIVE"
            ? `${visibleCount} inactive matching`
            : `${visibleCount} matching of ${totalCount} students`}
        </p>
      </div>
    </div>
  );
}
