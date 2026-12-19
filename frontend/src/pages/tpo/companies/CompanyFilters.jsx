import React from "react";
import { Search, X, Plus } from "lucide-react";

export default function CompanyFilters({
    search,
    onSearchChange,
    status,
    onStatusChange,
    onClear,
    onAddCompany,
}) {
    const hasFilters = search.trim() !== "" || status !== "ALL";

    return (
        <div className="bg-white border border-[#E5E7EB] rounded-lg p-4">
            <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
                <div className="relative flex-1">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />

                    <input
                        type="search"
                        value={search}
                        onChange={(event) => onSearchChange(event.target.value)}
                        placeholder="Search companies..."
                        className="w-full pl-9 pr-9 py-2.5 border border-gray-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-amber-300 focus:border-amber-400"
                    />

                    {search && (
                        <button
                            type="button"
                            onClick={() => onSearchChange("")}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                            aria-label="Clear search"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {[
                        { label: "All Companies", value: "ALL" },
                        { label: "Active", value: "true" },
                        { label: "Inactive", value: "false" },
                    ].map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            onClick={() => onStatusChange(option.value)}
                            className={`px-3 py-2 rounded-md border text-xs font-semibold ${status === option.value
                                    ? "bg-slate-900 text-white border-slate-900"
                                    : "bg-white text-gray-600 border-gray-300 hover:bg-gray-50"
                                }`}
                        >
                            {option.label}
                        </button>
                    ))}

                    {hasFilters && (
                        <button
                            type="button"
                            onClick={onClear}
                            className="px-2 py-2 text-xs font-medium text-gray-500 hover:text-gray-900"
                        >
                            Clear
                        </button>
                    )}

                    <button
                        type="button"
                        onClick={onAddCompany}
                        className="px-4 py-2.5 rounded-md bg-[#FECC00] hover:bg-[#EABD00] text-gray-900 text-xs font-bold flex items-center gap-2"
                    >
                        <Plus className="w-4 h-4" />
                        Add Company
                    </button>
                </div>
            </div>
        </div>
    );
}