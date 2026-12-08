import React from "react";
import { useSearchParams } from "react-router-dom";
import { BarChart3, FileSpreadsheet } from "lucide-react";
import AnalyticsOverviewTab from "./analytics/AnalyticsOverviewTab";
import ReportBuilderTab from "./analytics/ReportBuilderTab";

const TABS = [
  {
    id: "overview",
    label: "Analytics Overview",
    icon: BarChart3,
  },
  {
    id: "reports",
    label: "Report Builder & Exports",
    icon: FileSpreadsheet,
  },
];

/**
 * Analytics & Reports Console (/analytics)
 * Shared 2-tab shell isolating Tab 1 (Analytics Overview) and Tab 2 (Report Builder & Exports).
 * Access: TPO Admin / Staff
 */
export default function TpoAnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const activeTab = TABS.some((tab) => tab.id === requestedTab) ? requestedTab : "overview";

  const handleTabChange = (tabId) => {
    if (tabId === "overview") {
      setSearchParams({}, { replace: true });
      return;
    }
    setSearchParams({ tab: tabId }, { replace: true });
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#F8FAFC]">
      {/* Top Header Bar */}
      <header className="h-16 bg-white border-b border-[#E5E7EB] px-4 sm:px-8 flex items-center justify-between sticky top-0 z-20">
        <div className="flex items-center gap-2 text-xs text-gray-500 font-medium select-none">
          <span>Institutional Intelligence</span>
          <span>/</span>
          <span className="text-gray-900 font-semibold">Analytics &amp; Reports</span>
        </div>

        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs text-slate-700 font-medium select-none">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>AY 2025–26</span>
        </div>
      </header>

      {/* Two-Tab Navigation Strip */}
      <div className="bg-white border-b border-[#E5E7EB] px-4 sm:px-8">
        <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Analytics and reports sections">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex items-center gap-2 py-3 text-xs font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? "border-[#FECC00] text-[#111827]"
                    : "border-transparent text-gray-500 hover:text-gray-800"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Active Tab Content */}
      <main className="p-4 sm:p-8 flex-1">
        {activeTab === "overview" ? (
          <AnalyticsOverviewTab onOpenReports={() => handleTabChange("reports")} />
        ) : (
          <ReportBuilderTab />
        )}
      </main>
    </div>
  );
}
