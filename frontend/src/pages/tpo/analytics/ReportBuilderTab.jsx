import React from "react";
import { FileSpreadsheet } from "lucide-react";

/**
 * Tab 2: Report Builder & Exports (/analytics?tab=reports)
 * Quick report templates, filterable student placement preview, and 1-click PDF/Excel downloads.
 * Owner: Riya (replace this placeholder with ReportBuilderTab implementation).
 */
export default function ReportBuilderTab() {
  return (
    <section className="bg-white border border-[#E5E7EB] rounded p-6 sm:p-8">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded bg-[#FECC00]/20 border border-[#FECC00]/40 flex items-center justify-center shrink-0">
          <FileSpreadsheet className="w-4 h-4 text-[#111827]" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-[#111827] tracking-tight">Report Builder &amp; Exports</h1>
          <p className="text-xs text-gray-600 mt-1">
            Configure custom placement filters, preview matching student records live, and generate PDF or Excel reports.
          </p>
        </div>
      </div>

      <div className="mt-6 rounded border border-dashed border-gray-300 bg-[#F8FAFC] p-5 text-xs text-gray-600 space-y-1.5">
        <p className="font-semibold text-[#111827]">Tab 2 Workspace Ready (Report Builder &amp; Exports)</p>
        <p>
          Build inside <code className="font-mono text-[#111827]">frontend/src/pages/tpo/analytics/ReportBuilderTab.jsx</code> and{" "}
          <code className="font-mono text-[#111827]">frontend/src/api/reports.js</code> without editing{" "}
          <code className="font-mono text-[#111827]">TpoAnalyticsPage.jsx</code>.
        </p>
      </div>
    </section>
  );
}
