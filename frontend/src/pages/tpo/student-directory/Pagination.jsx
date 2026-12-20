import React from "react";
import { visiblePages } from "../../../utils/pagination";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({
  currentPage = 1,
  totalPages = 1,
  totalItems = 0,
  pageSize = 25,
  onPageChange,
  recordLabel = "candidate records",
}) {
  const safeCurrentPage = Math.max(1, Math.min(currentPage, Math.max(1, totalPages)));
  const startItem = totalItems === 0 ? 0 : Math.min((safeCurrentPage - 1) * pageSize + 1, totalItems);
  const endItem = Math.min(safeCurrentPage * pageSize, totalItems);

  return (
    <div className="flex items-center justify-between flex-wrap gap-3 text-xs text-gray-500 font-medium py-3 select-none">
      <div>
        Showing <span className="font-semibold text-gray-900 tabular-nums">{startItem}</span> to{" "}
        <span className="font-semibold text-gray-900 tabular-nums">{endItem}</span> of{" "}
        <span className="font-semibold text-gray-900 tabular-nums">{totalItems.toLocaleString()}</span>{" "}
        {recordLabel}
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={safeCurrentPage <= 1}
          onClick={() => onPageChange(safeCurrentPage - 1)}
          className="console-button console-button-secondary"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Previous</span>
        </button>

        {visiblePages(safeCurrentPage, totalPages).map(page => typeof page === "string" ?
          <span key={page} className="px-1 text-gray-400" aria-hidden="true">…</span> :
          <button key={page} type="button" aria-label={`Page ${page}`} aria-current={page === safeCurrentPage ? "page" : undefined} onClick={() => onPageChange(page)} className={`w-9 h-9 rounded flex items-center justify-center font-bold text-xs ${page === safeCurrentPage ? "bg-[#111827] text-white" : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"}`}>{page}</button>
        )}

        <button
          type="button"
          disabled={safeCurrentPage >= totalPages}
          onClick={() => onPageChange(safeCurrentPage + 1)}
          className="console-button console-button-secondary"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
