import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

function getPageItems(currentPage, totalPages) {
    if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const items = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    if (start > 2) items.push("ellipsis-start");
    for (let page = start; page <= end; page += 1) {
        items.push(page);
    }
    if (end < totalPages - 1) items.push("ellipsis-end");
    items.push(totalPages);

    return items;
}

export default function CompanyPagination({
    currentPage,
    totalPages,
    totalItems,
    pageSize,
    onPageChange,
}) {
    const safeTotalPages = Math.max(1, totalPages);
    const safeCurrentPage = Math.min(Math.max(1, currentPage), safeTotalPages);
    const start = totalItems === 0 ? 0 : (safeCurrentPage - 1) * pageSize + 1;
    const end = Math.min(safeCurrentPage * pageSize, totalItems);
    const pageItems = getPageItems(safeCurrentPage, safeTotalPages);

    return (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 py-3">
            <p className="text-xs text-gray-500">
                Showing{" "}
                <span className="font-semibold text-gray-800">{start}-{end}</span>
                {" "}of{" "}
                <span className="font-semibold text-gray-800">{totalItems}</span>
                {" "}companies
            </p>

            <div className="flex flex-wrap items-center justify-center gap-1.5">
                <button
                    type="button"
                    disabled={safeCurrentPage <= 1}
                    onClick={() => onPageChange(safeCurrentPage - 1)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs font-medium text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                    aria-label="Previous page"
                >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Prev</span>
                </button>

                {pageItems.map((item) =>
                    typeof item === "string" ? (
                        <span key={item} className="px-1 text-xs text-gray-400">
                            ...
                        </span>
                    ) : (
                        <button
                            key={item}
                            type="button"
                            aria-current={safeCurrentPage === item ? "page" : undefined}
                            onClick={() => onPageChange(item)}
                            className={`min-w-[28px] h-7 px-2 rounded-md text-xs font-semibold tabular-nums transition-colors ${
                                safeCurrentPage === item
                                    ? "bg-[#111827] text-white"
                                    : "border border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                            }`}
                        >
                            {item}
                        </button>
                    )
                )}

                <button
                    type="button"
                    disabled={safeCurrentPage >= safeTotalPages}
                    onClick={() => onPageChange(safeCurrentPage + 1)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-gray-300 bg-white text-xs font-medium text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-gray-50"
                    aria-label="Next page"
                >
                    <span>Next</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                </button>
            </div>
        </div>
    );
}