import React from "react";
import { Download, X } from "lucide-react";
import { AnimatePresence, motion as Motion } from "framer-motion";

export default function BulkActionBar({
  selectedCount = 0,
  onClearSelection,
  onExportSelected,
}) {
  return (
    <AnimatePresence>
      {selectedCount > 0 && (
        <div className="fixed inset-x-0 bottom-4 sm:bottom-6 z-40 flex justify-center px-4 pointer-events-none">
          <Motion.div
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto w-full sm:w-auto max-w-full bg-[#111827] text-white px-4 sm:px-5 py-2.5 rounded-2xl sm:rounded-full shadow-xl border border-gray-700 flex items-center justify-center flex-wrap gap-x-3 gap-y-1.5 sm:gap-4 text-xs font-semibold"
          >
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
          </Motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
