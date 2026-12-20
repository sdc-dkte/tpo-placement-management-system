import React from "react";
import { Download, X } from "lucide-react";

export default function BulkActionBar({
  selectedCount = 0,
  onClearSelection,
  onExportSelected,
}) {
  if (selectedCount === 0) return null;

  return (
    <div className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[calc(100vw-2rem)] sm:w-auto max-w-[calc(100vw-2rem)] bg-[#111827] text-white px-4 sm:px-5 py-2.5 rounded-2xl sm:rounded-full shadow-xl border border-gray-700 flex items-center justify-center flex-wrap gap-x-3 gap-y-1.5 sm:gap-4 text-xs font-semibold">
      <div className="flex items-center gap-2 whitespace-nowrap">
        <span className="w-5 h-5 rounded-full bg-[#FECC00] text-[#111827] flex items-center justify-center font-bold text-[11px] tabular-nums">
          {selectedCount}
        </span>
        <span>candidates selected</span>
      </div>

      <div className="hidden sm:block h-4 w-px bg-gray-700" />

      <button
        type="button"
        onClick={onExportSelected}
        className="flex items-center gap-1.5 hover:text-[#FECC00] transition cursor-pointer whitespace-nowrap"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Export Selected CSV</span>
      </button>

      <div className="h-4 w-px bg-gray-700" />

      <button
        type="button"
        onClick={onClearSelection}
        className="text-gray-400 hover:text-white transition flex items-center gap-1 cursor-pointer whitespace-nowrap"
      >
        <X className="w-3.5 h-3.5" />
        <span>Clear</span>
      </button>
    </div>
  );
}
