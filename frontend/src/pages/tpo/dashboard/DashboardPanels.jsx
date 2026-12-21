import { createElement, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, ArrowRight, BarChart3, BriefcaseBusiness, Building2, CalendarDays, CheckCircle2, ChevronRight, Clock3, FileText, GraduationCap, IndianRupee, Plus, TrendingUp, Users } from "lucide-react";
import { ConsoleButton, ConsoleEmptyState, ConsoleFilterTabs, ConsoleMetrics, DriveStatusBadge } from "../../../components/console/ConsoleUI";
import { formatCTC, formatDriveDate, getInitials } from "../../../utils/drives";

const numberFormat = new Intl.NumberFormat("en-IN");
const formatNumber = value => value != null && Number.isFinite(Number(value)) ? numberFormat.format(Number(value)) : "—";
const formatPercent = value => value != null && Number.isFinite(Number(value)) ? `${Number(value).toFixed(1)}%` : "—";
const formatTime = date => date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

function SectionHeader({ id, title, description, to, action }) {
  return <header className="flex flex-wrap items-start justify-between gap-2 border-b border-gray-200 px-4 py-4 sm:px-5">
    <div className="min-w-0">
      <h2 id={id} className="text-base font-semibold tracking-tight text-gray-900">{title}</h2>
      {description && <p className="mt-1 text-xs leading-5 text-gray-500">{description}</p>}
    </div>
    {to && <Link to={to} className="inline-flex min-h-11 items-center gap-1 rounded text-xs font-semibold text-gray-600 hover:text-gray-900 sm:min-h-9">{action}<ChevronRight aria-hidden="true" className="h-3.5 w-3.5" /></Link>}
  </header>;
}

function ResourceNotice({ resource }) {
  if (!resource.error) return null;
  return <div role="status" className="flex flex-wrap items-start gap-2 rounded border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">
    <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
    <div className="min-w-0 flex-1">
      <p>{resource.error}</p>
      {resource.updatedAt && <p className="mt-1">Showing data from <span className="tabular-nums">{formatTime(resource.updatedAt)}</span>. It may have changed.</p>}
    </div>
    <ConsoleButton onClick={resource.refresh} disabled={resource.loading}>Try again</ConsoleButton>
  </div>;
}

function LoadingRows({ label, count = 3 }) {
  return <div role="status" className="space-y-4 p-5">
    <span className="sr-only">{label}</span>
    {Array.from({ length: count }, (_, index) => <div key={index} aria-hidden="true" className="space-y-2 animate-pulse motion-reduce:animate-none">
      <div className="h-3 w-2/5 rounded bg-slate-100" /><div className="h-3 w-3/4 rounded bg-slate-100" />
    </div>)}
  </div>;
}

export function DashboardSummary({ resource }) {
  const overview = resource.data;
  const metrics = overview && [
    { label: "Registered students", value: formatNumber(overview.totalStudents), description: "Active student accounts", icon: GraduationCap },
    { label: "Placed students", value: formatNumber(overview.placedStudents), description: `${formatPercent(overview.placementPercentage)} of registered students`, icon: CheckCircle2, tone: "success" },
    { label: "Average package", value: overview.placedStudents > 0 ? formatCTC(overview.averagePackage) : "—", description: "CTC per placed student", icon: IndianRupee },
    { label: "Highest package", value: overview.placedStudents > 0 ? formatCTC(overview.highestPackage) : "—", description: "Highest recorded placement CTC", icon: TrendingUp },
  ].map(item => ({ ...item, value: <><span className="dashboard-metric-icon">{createElement(item.icon, { "aria-hidden": true, size: 18, strokeWidth: 1.7 })}</span><span>{item.value}</span></> }));
  return <section aria-labelledby="placement-snapshot-title" className="dashboard-summary space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="placement-snapshot-title" className="text-sm font-semibold text-gray-900">Placement at a glance</h2>
      <span className="text-xs text-gray-500 tabular-nums">{resource.updatedAt ? `Updated ${formatTime(resource.updatedAt)}` : "All academic years"}</span>
    </div>
    <ResourceNotice resource={resource} />
    {overview ? <ConsoleMetrics items={metrics} divided={false} /> : resource.loading ? <div className="console-section"><LoadingRows label="Loading placement summary" count={2} /></div> : null}
  </section>;
}

const workspaces = [
  { title: "Recruitment drives", description: "Schedules, shortlists & selections", to: "/drives", action: "Create a drive", actionTo: "/drives?create=1", icon: BriefcaseBusiness },
  { title: "Student directory", description: "Dossiers, eligibility & batch uploads", to: "/students", action: "Manage students", actionTo: "/students", icon: Users },
  { title: "Company directory", description: "Recruiters, contacts & job roles", to: "/companies", action: "Add a company", actionTo: "/companies?create=1", icon: Building2 },
  { title: "Analytics & reports", description: "Placement insights & institutional reports", to: "/analytics", action: "Build a report", actionTo: "/analytics?tab=reports", icon: BarChart3 },
];

export function DashboardWorkspaces() {
  return <section aria-labelledby="workspace-title" className="console-section dashboard-workspaces min-w-0">
    <SectionHeader id="workspace-title" title="Your workspace" description="Quick access to everyday tasks" />
    <nav aria-label="TPO workspaces" className="divide-y divide-gray-100">
      {workspaces.map(({ title, description, to, action, actionTo, icon: Icon }) => <div key={to} className="dashboard-workspace-row">
        <Link to={to} className="group flex min-h-11 flex-1 items-center gap-3 rounded min-w-0">
          <span className="dashboard-workspace-icon">{createElement(Icon, { "aria-hidden": true, className: "h-4 w-4" })}</span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-gray-900 group-hover:underline">{title}</span><span className="mt-1 block text-xs leading-5 text-gray-500">{description}</span></span>
          {actionTo === to && <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-gray-400 group-hover:text-gray-900" />}
        </Link>
        {actionTo !== to && <Link to={actionTo} aria-label={action} title={action} className="dashboard-workspace-shortcut">{actionTo.includes("reports") ? <FileText aria-hidden="true" size={16} /> : <Plus aria-hidden="true" size={16} />}</Link>}
      </div>)}
    </nav>
  </section>;
}

export function RecruitmentSchedule({ ongoing, upcoming }) {
  const [activeTab, setActiveTab] = useState("ONGOING");
  const resource = activeTab === "ONGOING" ? ongoing : upcoming;
  const drives = resource.data?.data;
  const total = resource.data?.pagination?.total;
  return <section aria-labelledby="recruitment-schedule-title" className="console-section min-w-0">
    <SectionHeader id="recruitment-schedule-title" title="Recruitment schedule" description="Ongoing and upcoming drives, earliest dates first." to="/drives" action="All drives" />
    <div className="px-4 sm:px-5"><ConsoleFilterTabs label="Dashboard drive status" value={activeTab} onChange={setActiveTab} items={[
      { key: "ONGOING", label: "Ongoing", count: ongoing.data?.pagination?.total ?? "—" },
      { key: "UPCOMING", label: "Upcoming", count: upcoming.data?.pagination?.total ?? "—" },
    ]} /></div>
    {resource.error && <div className="px-4 pt-3 sm:px-5"><ResourceNotice resource={resource} /></div>}
    {resource.loading && !drives ? <LoadingRows label="Loading recruitment schedule" /> : drives?.length ? <>
      <ul className="divide-y divide-gray-200">
        {drives.map(drive => <li key={drive.id}>
          <Link to={`/drives/${drive.id}`} className="group flex items-start gap-3 px-4 py-4 transition-colors hover:bg-slate-50 sm:px-5">
            <span aria-hidden="true" className="hidden h-10 w-10 shrink-0 items-center justify-center rounded border border-gray-200 bg-slate-50 text-xs font-semibold text-gray-600 sm:flex">{getInitials(drive.company?.name || drive.companyName)}</span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-gray-900 group-hover:underline">{drive.company?.name || drive.companyName || "Recruiting company"}</p>
                <DriveStatusBadge status={drive.status} />
              </div>
              <p className="mt-1 break-words text-xs leading-5 text-gray-600">{drive.title || drive.jobRole?.title || "Placement opportunity"}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs leading-5 text-gray-500">
                <span className="inline-flex items-center gap-1.5 tabular-nums"><CalendarDays aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />{formatDriveDate(drive.driveDate)}</span>
                <span className="font-medium text-gray-700 tabular-nums">{formatCTC(drive.packageLPA)}</span>
                {drive.venue && <span className="break-words">{drive.venue}</span>}
              </div>
            </div>
            <ChevronRight aria-hidden="true" className="mt-1.5 h-4 w-4 shrink-0 text-gray-400 group-hover:text-gray-900" />
          </Link>
        </li>)}
      </ul>
      <p className="border-t border-gray-200 px-4 py-3 text-xs text-gray-500 tabular-nums sm:px-5">Showing {drives.length}{total != null && ` of ${formatNumber(total)}`} {activeTab.toLowerCase()} {(total ?? drives.length) === 1 ? "drive" : "drives"}{resource.updatedAt && ` · Updated ${formatTime(resource.updatedAt)}`}</p>
    </> : drives && <div className="dashboard-schedule-empty">
      <span aria-hidden="true" className="dashboard-calendar-icon"><CalendarDays size={28} strokeWidth={1.5} /></span>
      <ConsoleEmptyState title={`No ${activeTab.toLowerCase()} drives`} message={activeTab === "ONGOING" ? "Your next recruitment cycle starts here. Check upcoming drives or schedule a new opportunity." : "Bring your next recruiting partner on campus. Create a drive to get started."} actions={<Link to="/drives?create=1" className="console-button console-button-secondary"><Plus aria-hidden="true" size={15} />Create a drive</Link>} />
    </div>}
  </section>;
}

export function DepartmentPerformance({ resource }) {
  const departments = [...(resource.data?.departmentSummaries || [])].sort((a, b) => b.placementPercentage - a.placementPercentage);
  return <section aria-labelledby="department-performance-title" className="console-section min-w-0">
    <SectionHeader id="department-performance-title" title="Department performance" description="Placed students as a share of each department’s registered students." to="/analytics" action="Explore analytics" />
    {!resource.data ? resource.loading ? <LoadingRows label="Loading department performance" /> : <div className="space-y-3 p-5"><p className="text-sm text-gray-500">Department data is unavailable.</p><ConsoleButton onClick={resource.refresh} disabled={resource.loading}>Try again</ConsoleButton></div> : !departments.length ? <ConsoleEmptyState title="No department data yet" message="Department progress will appear when students are registered." /> : <>
      {resource.error && <p role="status" className="px-5 pt-4 text-xs text-amber-800">Showing the last loaded department data.</p>}
      <dl className="dashboard-departments">
          {departments.map(department => {
            const rate = Math.max(0, Math.min(100, Number(department.placementPercentage) || 0));
            return <div key={department.departmentId} className="min-w-0">
              <dt className="flex items-center justify-between gap-2 text-sm font-semibold text-gray-900"><span>{department.departmentCode || department.departmentName}</span><span className="tabular-nums">{department.totalStudents > 0 ? formatPercent(department.placementPercentage) : "—"}</span></dt>
              <dd className="mt-1 truncate text-xs text-gray-500" title={department.departmentName}>{department.departmentName}</dd>
              <dd className="dashboard-department-track" aria-hidden="true"><span style={{ width: `${rate}%` }} /></dd>
              <dd className="text-xs text-gray-500 tabular-nums">{formatNumber(department.placedStudents)} of {formatNumber(department.totalStudents)} placed</dd>
            </div>;
          })}
      </dl>
    </>}
  </section>;
}

export function PlacementProgress({ resource }) {
  const overview = resource.data;
  const progress = Math.max(0, Math.min(100, Number(overview?.placementPercentage) || 0));
  return <section aria-labelledby="placement-progress-title" className="dashboard-progress min-w-0">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="placement-progress-title" className="text-xs font-semibold uppercase tracking-widest text-slate-300">Placement progress</h2><span className="dashboard-scope">All academic years</span></div>
    {!overview ? resource.loading ? <LoadingRows label="Loading placement progress" /> : <div className="space-y-3 py-5"><p className="text-sm">Placement progress is unavailable.</p><ConsoleButton onClick={resource.refresh} disabled={resource.loading}>Try again</ConsoleButton></div> : overview.totalStudents === 0 ? <ConsoleEmptyState title="No registered students yet" message="Add students in the directory to start tracking placements." actions={<Link to="/students" className="console-button console-button-secondary">Open student directory</Link>} /> : <div>
      {resource.error && <p role="status" className="mt-4 text-xs text-amber-200">Showing the last loaded placement data.</p>}
      <div className="dashboard-progress-value"><p className="tabular-nums">{formatPercent(overview.placementPercentage)}</p><span>of registered students placed</span></div>
      <div className="dashboard-progress-track" aria-hidden="true"><span style={{ width: `${progress}%` }} /></div>
      <dl className="dashboard-progress-counts">
        <div><dt>Placed students</dt><dd className="tabular-nums">{formatNumber(overview.placedStudents)}</dd></div>
        <div><dt>Not yet placed</dt><dd className="tabular-nums">{formatNumber(overview.unplacedStudents)}</dd></div>
      </dl>
      <div className="dashboard-progress-footer"><p>Selected + Offer accepted<br />Active student accounts</p><Link to="/students" aria-label="Open student directory"><ArrowRight aria-hidden="true" size={18} /></Link></div>
    </div>}
  </section>;
}

const campaignStatusStyles = {
  DRAFT: "bg-slate-100 text-slate-700", QUEUED: "bg-amber-50 text-amber-800", SENDING: "bg-blue-50 text-blue-800",
  COMPLETED: "bg-emerald-50 text-emerald-800", COMPLETED_WITH_FAILURES: "bg-amber-50 text-amber-800", FAILED: "bg-rose-50 text-rose-700", CANCELLED: "bg-slate-100 text-slate-700",
};

export function RecentCampaigns({ resource }) {
  return <section aria-labelledby="recent-outreach-title" className="console-section min-w-0">
    <SectionHeader id="recent-outreach-title" title="Recent outreach" description="The three most recently created email campaigns." />
    {resource.error && <div className="px-4 pt-3 sm:px-5"><ResourceNotice resource={resource} /></div>}
    {!resource.data ? resource.loading && <LoadingRows label="Loading recent outreach" /> : !resource.data.length ? <ConsoleEmptyState title="No email campaigns yet" message="Campaigns created from recruitment drives will appear here." /> : <ul className="divide-y divide-gray-200">
      {resource.data.map(campaign => <li key={campaign.id} className="px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-2"><p className="min-w-0 break-words text-sm font-medium text-gray-900">{campaign.subject || "Untitled campaign"}</p><span className={`rounded px-2 py-1 text-[11px] font-medium ${campaignStatusStyles[campaign.status] || "bg-slate-100 text-slate-700"}`}>{campaign.status?.replaceAll("_", " ") || "Unknown"}</span></div>
        <p className="mt-2 text-xs leading-5 text-gray-500 tabular-nums">{formatNumber(campaign.recipientCount)} recipients · {formatNumber(campaign.sentCount)} sent{campaign.failedCount > 0 && <span className="text-rose-700"> · {formatNumber(campaign.failedCount)} failed</span>}</p>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
          {campaign.createdAt && <span className="inline-flex items-center gap-1 tabular-nums"><Clock3 aria-hidden="true" className="h-3 w-3" />{new Date(campaign.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>}
          {campaign.driveId && <Link to={`/drives/${campaign.driveId}`} className="inline-flex min-h-11 items-center gap-1 rounded font-semibold text-gray-600 hover:text-gray-900 sm:min-h-9">Open drive<ChevronRight aria-hidden="true" className="h-3.5 w-3.5" /></Link>}
        </div>
      </li>)}
    </ul>}
  </section>;
}
