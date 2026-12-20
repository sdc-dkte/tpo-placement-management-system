
import React from "react";
import { useSearchParams } from "react-router-dom";
import {
  BarChart3,
  FileSpreadsheet,
  TrendingUp,
  Sparkles,
  ArrowRight,
} from "lucide-react";

import AnalyticsOverviewTab from "./analytics/AnalyticsOverviewTab";
import ReportBuilderTab from "./analytics/ReportBuilderTab";

const TABS = [
  {
    id: "overview",
    label: "Analytics Overview",
    icon: BarChart3,
    description: "Placement performance and institutional insights",
    activeColor: "border-blue-500 text-blue-700",
    iconBg: "bg-blue-100",
  },
  {
    id: "reports",
    label: "Reports & Exports",
    icon: FileSpreadsheet,
    description: "Generate and manage placement reports",
    activeColor: "border-violet-500 text-violet-700",
    iconBg: "bg-violet-100",
  },
];

export default function TpoAnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const requestedTab = searchParams.get("tab");

  const activeTab = TABS.some(
    (tab) => tab.id === requestedTab
  )
    ? requestedTab
    : "overview";

  const handleTabChange = (tabId) => {
    if (tabId === "overview") {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ tab: tabId }, { replace: true });
    }
  };

  const currentTab = TABS.find(
    (tab) => tab.id === activeTab
  );

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-[#F8FAFC]">

      {/* Compact header */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-[#E5E7EB] bg-white px-4 sm:px-6 lg:px-8">

        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-600">
            <TrendingUp size={19} />
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-base font-bold text-gray-900">
                Analytics & Reports
              </h1>

              <span className="hidden rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-700 sm:inline-flex">
                Intelligence
              </span>
            </div>

            <p className="hidden text-[11px] text-gray-500 sm:block">
              Institutional placement performance and reporting
            </p>
          </div>
        </div>

        <div className="hidden items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 sm:flex">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span className="text-xs font-semibold text-emerald-700">
            Analytics Workspace
          </span>
        </div>
      </header>

      {/* Colorful navigation */}
      <div className="border-b border-[#E5E7EB] bg-white px-4 sm:px-6 lg:px-8">
        <nav
          className="flex gap-5 overflow-x-auto"
          aria-label="Analytics sections"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabChange(tab.id)}
                aria-current={isActive ? "page" : undefined}
                className={`group inline-flex shrink-0 items-center gap-2.5 border-b-[3px] py-3 text-xs font-bold transition-colors ${
                  isActive
                    ? tab.activeColor
                    : "border-transparent text-gray-500 hover:text-gray-900"
                }`}
              >
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                    isActive
                      ? tab.iconBg
                      : "bg-gray-100 group-hover:bg-gray-200"
                  }`}
                >
                  <Icon size={16} />
                </span>

                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Colorful section introduction */}
      <div className="px-4 pt-5 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-md border border-[#E5E7EB] bg-white p-4 sm:p-5">

          <div
            className={`absolute inset-y-0 left-0 w-1 ${
              activeTab === "overview"
                ? "bg-blue-500"
                : "bg-violet-500"
            }`}
          />

          <div className="relative flex items-center justify-between gap-3 pl-2">
            <div className="flex min-w-0 items-center gap-3">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-md ${
                  activeTab === "overview"
                    ? "bg-blue-50 text-blue-600"
                    : "bg-violet-50 text-violet-600"
                }`}
              >
                {activeTab === "overview" ? (
                  <BarChart3 size={22} />
                ) : (
                  <FileSpreadsheet size={22} />
                )}
              </div>

              <div className="min-w-0">
                <h2 className="text-base font-bold text-gray-900">
                  {currentTab.label}
                </h2>

                <p className="mt-0.5 text-xs text-gray-500">
                  {currentTab.description}
                </p>
              </div>
            </div>

            <div className="hidden items-center gap-1.5 text-xs font-semibold text-gray-400 md:flex">
              <Sparkles size={14} />
              DKTE Placement Intelligence
            </div>
          </div>
        </div>
      </div>

      {/* Active tab content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        {activeTab === "overview" ? (
          <AnalyticsOverviewTab
            onOpenReports={() => handleTabChange("reports")}
          />
        ) : (
          <ReportBuilderTab />
        )}
      </main>
    </div>
  );
}
