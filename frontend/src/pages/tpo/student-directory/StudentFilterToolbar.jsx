import React from "react";
import { ConsoleSearch } from "../../../components/console/ConsoleUI";
import { RotateCcw, ChevronDown, UserPlus } from "lucide-react";

export default function StudentFilterToolbar({
  searchQuery,
  onSearchChange,
  cgpaFilter,
  onCgpaFilterChange,
  backlogFilter,
  onBacklogFilterChange,
  statusFilter,
  onStatusFilterChange,
  onClearFilters,
  totalCount,
  visibleCount,
  onAddStudent,
}) {
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    cgpaFilter !== "ALL" ||
    backlogFilter !== "ALL" ||
    statusFilter !== "ALL";

  return (
    <div className="console-filter-controls">
      <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
        <ConsoleSearch label="Search students" value={searchQuery} onChange={onSearchChange} placeholder="Search student name, PRN…" />

        {/* CGPA Aggregates Dropdown */}
        <div className="relative">
          <select
            value={cgpaFilter}
            onChange={(e) => onCgpaFilterChange(e.target.value)}
            aria-label="Filter by CGPA"
            className="console-select appearance-none pr-8"
          >
            <option value="ALL">CGPA: All Aggregates</option>
            <option value="9.0">CGPA: ≥ 9.0</option>
            <option value="8.0">CGPA: ≥ 8.0</option>
            <option value="7.0">CGPA: ≥ 7.0</option>
            <option value="6.0">CGPA: ≥ 6.0</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Backlogs Filter Dropdown */}
        <div className="relative">
          <select
            value={backlogFilter}
            onChange={(e) => onBacklogFilterChange(e.target.value)}
            aria-label="Filter by Backlogs"
            className="console-select appearance-none pr-8"
          >
            <option value="ALL">Backlogs: All</option>
            <option value="ZERO">Backlogs: 0 Active</option>
            <option value="HAS_BACKLOGS">Backlogs: 1+ Active</option>
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Status Dropdown */}
        <div className="relative">
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value)}
            aria-label="Filter by Placement Status"
            className="console-select appearance-none pr-8"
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

        {/* Clear Filters Button */}
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-900 font-medium px-2 py-1 rounded-md hover:bg-gray-100 transition cursor-pointer"
          >
            <RotateCcw className="w-3 h-3 text-gray-400" />
            <span>Clear Filters</span>
          </button>
        )}
      </div>

      {/* Right Controls: Showing Count & + Add Student CTA */}
      <div className="flex items-center gap-3 ml-auto flex-wrap">
        <div className="text-xs text-gray-500 font-medium whitespace-nowrap">
          Showing <span className="font-semibold text-gray-900 tabular-nums">{visibleCount}</span> of{" "}
          <span className="font-semibold text-gray-900 tabular-nums">{totalCount}</span>
        </div>

        {onAddStudent && (
          <button
            type="button"
            onClick={onAddStudent}
            className="px-3.5 py-1.5 rounded-md bg-dkte-gold hover:bg-dkte-gold-hover text-[#111827] text-xs font-bold flex items-center gap-1.5 transition shadow-xs cursor-pointer active:scale-[0.98]"
          >
            <UserPlus className="w-3.5 h-3.5 text-[#111827]" />
            <span>+ Add Student</span>
          </button>
        )}
      </div>
    </div>
  );
}
