import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion as Motion } from "framer-motion";
import { ConsoleFilterTabs, ConsolePageHeader } from "../../components/console/ConsoleUI";
import AnalyticsOverviewTab from "./analytics/AnalyticsOverviewTab";
import ReportBuilderTab from "./analytics/ReportBuilderTab";
import { DEFAULT_FILTERS } from "./analytics/analyticsUtils";

const TABS = [{ key: "overview", label: "Analytics overview" }, { key: "reports", label: "Reports & exports" }];

export default function TpoAnalyticsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeSeason, setActiveSeason] = useState(DEFAULT_FILTERS.academicYear);
  const activeTab = searchParams.get("tab") === "reports" ? "reports" : "overview";
  const handleTabChange = tab => {
    if (tab === "overview") setActiveSeason(DEFAULT_FILTERS.academicYear);
    setSearchParams(tab === "reports" ? { tab } : {}, { replace: true });
  };
  return <main className="console-page flex-1">
    <ConsolePageHeader title="Analytics & reports" breadcrumbs={[{ label: "Analytics & reports" }]} description="Review placement performance and export institutional reports." actions={activeTab === "overview" && <span className="rounded border border-gray-200 bg-white px-3 py-2 text-xs text-gray-600 tabular-nums">Academic year {activeSeason}</span>} />
    <ConsoleFilterTabs items={TABS} value={activeTab} onChange={handleTabChange} label="Analytics and reports sections" />
    <AnimatePresence mode="wait">
      <Motion.div
        key={activeTab}
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.15, ease: [0.16, 1, 0.3, 1] }}
      >
        {activeTab === "overview" ? <AnalyticsOverviewTab onSeasonChange={setActiveSeason} /> : <ReportBuilderTab />}
      </Motion.div>
    </AnimatePresence>
  </main>;
}
