import React from "react";
import { BarChart3 } from "lucide-react";

/**
 * Tab 1: Analytics Overview (/analytics)
 * Branch-wise metrics, filterable placement KPIs, monthly momentum, top recruiters & multi-year trends.
 * Owner: Chetan (replace this placeholder with AnalyticsOverviewTab implementation).
 */
export default function AnalyticsOverviewTab({ onOpenReports }) {
  return (
    <section className="bg-white border border-[#E5E7EB] rounded p-6 sm:p-8">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded bg-slate-100 border border-[#E5E7EB] flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4 text-[#111827]" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#111827] tracking-tight">Analytics Overview</h1>
            <p className="text-xs text-gray-600 mt-1">
              Filterable institutional placement metrics, all-branch matrix, monthly momentum, and recruiter insights.
            </p>
          </div>
        </div>

        {onOpenReports && (
          <button
            type="button"
            onClick={onOpenReports}
            className="px-3 py-1.5 rounded border border-[#E5E7EB] bg-white hover:bg-gray-50 text-xs font-semibold text-[#111827] cursor-pointer"
          >
            Go to Report Builder
          </button>
        )}
      </div>

      <div className="mt-6 rounded border border-dashed border-gray-300 bg-[#F8FAFC] p-5 text-xs text-gray-600 space-y-1.5">
        <p className="font-semibold text-[#111827]">Tab 1 Workspace Ready (Analytics Overview)</p>
        <p>
          Build inside <code className="font-mono text-[#111827]">frontend/src/pages/tpo/analytics/AnalyticsOverviewTab.jsx</code> and{" "}
          <code className="font-mono text-[#111827]">frontend/src/api/analytics.js</code> without editing{" "}
          <code className="font-mono text-[#111827]">TpoAnalyticsPage.jsx</code>.
        </p>
      </div>
    </section>
  );
}
