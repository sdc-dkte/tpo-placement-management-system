import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function CompanyPagination({
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    onPageChange,
}) {
    const start = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
    const end = Math.min(currentPage * pageSize, totalItems);

    return (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-3">
            <p className="text-xs text-gray-500">
                Showing{" "}
                <span className="font-semibold text-gray-800">{start}-{end}</span>
                {" "}of{" "}
                <span className="font-semibold text-gray-800">{totalItems}</span>
                {" "}companies
            </p>

            <div className="flex items-center gap-2">
                <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => onPageChange(currentPage - 1)}
                    className="p-2 rounded-md border border-gray-300 text-gray-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                    aria-label="Previous page"
                >
                    <ChevronLeft className="w-4 h-4" />
                </button>

                <span className="text-xs text-gray-600 tabular-nums">
                    Page {currentPage} of {Math.max(1, totalPages)}
                </span>

                <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => onPageChange(currentPage + 1)}
                    className="p-2 rounded-md border border-gray-300 text-gray-600 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                    aria-label="Next page"
                >
                    <ChevronRight className="w-4 h-4" />
                </button>
            </div>
        </div>
    );
}