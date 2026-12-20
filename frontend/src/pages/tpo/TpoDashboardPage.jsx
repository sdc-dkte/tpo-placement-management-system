import { Link } from "react-router-dom";
import { Plus, RefreshCw } from "lucide-react";
import { apiClient } from "../../api/client";
import { getDrivesApi } from "../../api/drives";
import { getDashboardOverviewApi } from "../../api/students";
import { ConsoleButton, ConsolePageHeader } from "../../components/console/ConsoleUI";
import { useAuth } from "../../context/useAuth";
import { DashboardSummary, DashboardWorkspaces, DepartmentPerformance, PlacementProgress, RecentCampaigns, RecruitmentSchedule } from "./dashboard/DashboardPanels";
import useDashboardResource from "./dashboard/useDashboardResource";
import "./dashboard/dashboard.css";

async function loadOverview() {
  const response = await getDashboardOverviewApi();
  if (!response.success || !response.data) throw new Error(response.message || "Placement overview is unavailable.");
  return response.data;
}

async function loadDrives(status) {
  const response = await getDrivesApi({ status, limit: 5, sortBy: "driveDate", sortOrder: "asc" });
  if (!Array.isArray(response.data)) throw new Error("Drive schedule is unavailable.");
  return response;
}

const loadOngoing = () => loadDrives("ONGOING");
const loadUpcoming = () => loadDrives("UPCOMING");

async function loadCampaigns() {
  const response = await apiClient("/email-campaigns?limit=3");
  if (!Array.isArray(response.data)) throw new Error("Recent outreach is unavailable.");
  return response.data;
}

export default function TpoDashboardPage() {
  const { user } = useAuth();
  const overview = useDashboardResource(loadOverview);
  const ongoing = useDashboardResource(loadOngoing);
  const upcoming = useDashboardResource(loadUpcoming);
  const campaigns = useDashboardResource(loadCampaigns);
  const resources = [overview, ongoing, upcoming, campaigns];
  const busy = resources.some(resource => resource.loading);
  const greetingName = user?.name?.trim().split(/\s+/)[0];

  return (
    <main className="console-page tpo-dashboard flex-1">
      <ConsolePageHeader
        title="TPO overview"
        breadcrumbs={[{ label: "Overview" }]}
        description={`${greetingName ? `Welcome, ${greetingName}. ` : ""}Your placement snapshot and recruitment workspace.`}
        busy={busy}
        actions={<>
          <ConsoleButton onClick={() => resources.forEach(resource => resource.refresh())} disabled={busy}>
            <RefreshCw aria-hidden="true" className={`h-4 w-4 ${busy ? "animate-spin motion-reduce:animate-none" : ""}`} />Refresh
          </ConsoleButton>
          <Link to="/drives?create=1" className="console-button console-button-primary">
            <Plus aria-hidden="true" className="h-4 w-4" />New placement drive
          </Link>
        </>}
      />

      <div className="dashboard-overview-grid">
        <PlacementProgress resource={overview} />
        <DashboardSummary resource={overview} />
      </div>

      <div className="dashboard-body-grid">
        <div className="min-w-0 space-y-6">
          <RecruitmentSchedule ongoing={ongoing} upcoming={upcoming} />
          <DepartmentPerformance resource={overview} />
        </div>
        <div className="min-w-0 space-y-6">
          <DashboardWorkspaces />
          <RecentCampaigns resource={campaigns} />
        </div>
      </div>

      <footer className="flex flex-wrap justify-between gap-2 border-t border-gray-200 pt-4 text-xs text-gray-500">
        <span>Training &amp; Placement Cell · DKTE</span>
        <span>Overview includes all recorded academic years.</span>
      </footer>
    </main>
  );
}
