import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  GraduationCap,
  IndianRupee,
  RefreshCw,
  ShieldCheck,
  Target,
  Users,
  BriefcaseBusiness,
  AlertCircle,
} from 'lucide-react';
import { apiClient } from '../../api/client';
import { getDashboardOverviewApi } from '../../api/students';
import { useAuth } from '../../context/useAuth';

const numberFormat = new Intl.NumberFormat('en-IN');
const packageFormat = (value) =>
  Number.isFinite(Number(value)) ? `₹${Number(value).toFixed(2)} LPA` : '—';
const formatNumber = (value) =>
  Number.isFinite(Number(value)) ? numberFormat.format(Number(value)) : '—';
const formatPercent = (value) =>
  Number.isFinite(Number(value)) ? `${Number(value).toFixed(1)}%` : '—';

function MetricCard({ title, value, note, icon, accent = 'gold', detail }) {
  const accentClasses = {
    gold: 'bg-dkte-gold/15 text-[#8A6500]',
    green: 'bg-emerald-50 text-emerald-700',
    blue: 'bg-blue-50 text-blue-700',
    purple: 'bg-violet-50 text-violet-700',
    slate: 'bg-slate-100 text-slate-700',
  };

  return (
    <article className="min-w-0 rounded-md border border-dkte-border bg-white p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-bold uppercase tracking-[0.11em] text-slate-500">{title}</p>
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${accentClasses[accent] || accentClasses.gold}`}>
          {React.createElement(icon, { size: 17, strokeWidth: 2.1 })}
        </span>
      </div>
      <div className="mt-4 flex items-end justify-between gap-2">
        <p className="min-w-0 truncate text-[clamp(1.45rem,2.2vw,1.9rem)] font-bold leading-none tracking-tight text-dkte-dark tabular-nums">
          {value}
        </p>
        {detail ? <span className="shrink-0 text-[10px] font-semibold text-slate-400">{detail}</span> : null}
      </div>
      <p className="mt-2 min-h-[16px] text-xs leading-5 text-slate-500">{note}</p>
    </article>
  );
}

function SectionHeading({ eyebrow, title, action, onAction }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div className="min-w-0">
        {eyebrow ? <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">{eyebrow}</p> : null}
        <h2 className="text-base font-bold tracking-tight text-dkte-dark sm:text-lg">{title}</h2>
      </div>
      {action ? (
        <button type="button" onClick={onAction} className="group inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-slate-600 transition hover:text-dkte-dark">
          {action}<ChevronRight size={14} className="transition-transform group-hover:translate-x-0.5" />
        </button>
      ) : null}
    </div>
  );
}

function LoadingBlock() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="h-[142px] animate-pulse rounded-md border border-slate-200 bg-white p-5">
          <div className="h-3 w-28 rounded bg-slate-100" />
          <div className="mt-6 h-7 w-24 rounded bg-slate-100" />
          <div className="mt-3 h-3 w-36 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

function EmptyState({ title, message, action, onAction }) {
  return (
    <div className="flex min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-5 py-8 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-400 ">
        <BriefcaseBusiness size={18} />
      </div>
      <p className="text-sm font-semibold text-slate-700">{title}</p>
      <p className="mt-1 max-w-sm text-xs leading-5 text-slate-500">{message}</p>
      {action ? <button type="button" onClick={onAction} className="mt-4 text-xs font-bold text-slate-800 underline decoration-[#FECC00] decoration-2 underline-offset-4">{action}</button> : null}
    </div>
  );
}

function PlacementDonut({ placed, unplaced, percentage }) {
  const gradientId = `placementDonutGradient-${useId().replace(/:/g, '')}`;
  const safePlaced = Math.max(0, Number(placed) || 0);
  const safeUnplaced = Math.max(0, Number(unplaced) || 0);
  const total = safePlaced + safeUnplaced;
  const progress = total > 0 ? (safePlaced / total) * 100 : 0;
  const circumference = 2 * Math.PI * 48;
  const dash = (progress / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center sm:gap-8">
      <div className="relative h-40 w-40 shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" role="img" aria-label={`Placement rate ${formatPercent(percentage)}`}>
          <circle cx="60" cy="60" r="48" fill="none" stroke="#E9EEF4" strokeWidth="11" />
          {progress > 0 ? (
            <circle
              cx="60"
              cy="60"
              r="48"
              fill="none"
              stroke={`url(#${gradientId})`}
              strokeWidth="11"
              strokeLinecap="round"
              strokeDasharray={`${dash} ${circumference - dash}`}
              className="transition-all duration-1000 ease-out"
            />
          ) : null}
          <defs>
            <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#16A36A" />
              <stop offset="60%" stopColor="#22C55E" />
              <stop offset="100%" stopColor="#4ADE80" />
            </linearGradient>
          </defs>
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-[27px] font-bold tracking-tight text-dkte-dark tabular-nums">{formatPercent(percentage)}</span>
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Placed</span>
        </div>
      </div>
      <div className="w-full max-w-[210px] space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600"><span className="h-2.5 w-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-100" />Placed</div>
          <span className="text-sm font-bold text-dkte-dark tabular-nums">{formatNumber(safePlaced)}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-600"><span className="h-2.5 w-2.5 rounded-full bg-slate-300 ring-2 ring-slate-100" />Not yet placed</div>
          <span className="text-sm font-bold text-dkte-dark tabular-nums">{formatNumber(safeUnplaced)}</span>
        </div>
        <div className="border-t border-slate-100 pt-3">
          <p className="text-[11px] leading-5 text-slate-500">Placement progress reflects students recorded as selected or having accepted an offer.</p>
        </div>
      </div>
    </div>
  );
}

function DepartmentPerformance({ departments }) {
  if (!departments.length) {
    return <EmptyState title="No department data yet" message="Department performance will appear here when placement data is available." />;
  }

  const palette = ['bg-dkte-gold', 'bg-emerald-500', 'bg-blue-500', 'bg-violet-500'];

  return (
    <div className="space-y-4">
      {departments.map((department, idx) => {
        const rate = Math.max(0, Math.min(100, Number(department.placementPercentage) || 0));
        return (
          <div key={department.departmentId ?? department.departmentCode ?? department.departmentName ?? idx}>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-700">{department.departmentCode || department.departmentName || 'Department'}</p>
                <p className="mt-0.5 truncate text-[10px] text-slate-400">{department.departmentName || 'Department'} · {formatNumber(department.placedStudents)} / {formatNumber(department.totalStudents)} placed</p>
              </div>
              <span className="shrink-0 text-xs font-bold text-dkte-dark tabular-nums">{formatPercent(rate)}</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-700 ${palette[idx % palette.length]}`}
                style={{ width: `${rate}%` }}
                role="progressbar"
                aria-label={`${department.departmentName || department.departmentCode || 'Department'} placement rate`}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={rate}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DriveItem({ drive, onClick }) {
  const status = String(drive.status || 'UPCOMING').toUpperCase();
  const statusLabels = {
    ONGOING: 'Ongoing',
    UPCOMING: 'Upcoming',
    COMPLETED: 'Completed',
    CLOSED: 'Closed',
    CANCELLED: 'Cancelled',
    DRAFT: 'Draft',
  };
  const statusClasses = {
    ONGOING: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    UPCOMING: 'bg-amber-50 text-amber-800 border-amber-200',
    COMPLETED: 'bg-blue-50 text-blue-700 border-blue-200',
    CLOSED: 'bg-slate-100 text-slate-600 border-slate-200',
    CANCELLED: 'bg-rose-50 text-rose-700 border-rose-200',
    DRAFT: 'bg-slate-100 text-slate-600 border-slate-200',
  };
  const date = drive.driveDate ? new Date(drive.driveDate) : null;
  const validDate = date && !Number.isNaN(date.getTime());
  const dateLabel = validDate
    ? date.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : 'Date not announced';

  return (
    <button type="button" onClick={onClick} className="w-full rounded-md border border-slate-200 p-3 text-left transition-colors hover:border-slate-300 hover:bg-slate-50">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-dkte-dark">{drive.company?.name || drive.companyName || 'Recruiting company'}</p>
          <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-600">{drive.title || drive.jobRole?.title || 'Placement opportunity'}</p>
        </div>
        <span className={`shrink-0 rounded border px-2 py-1 text-[9px] font-bold uppercase tracking-wide ${statusClasses[status] || statusClasses.CLOSED}`}>
          {statusLabels[status] || status.replace(/_/g, ' ')}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[10px] text-slate-500">
        <span className="inline-flex items-center gap-1"><CalendarDays size={12} />{dateLabel}</span>
        {drive.venue ? <span className="inline-flex items-center gap-1"><Building2 size={12} />{drive.venue}</span> : null}
        {drive.packageLPA !== undefined && drive.packageLPA !== null ? <span className="inline-flex items-center gap-1 font-semibold text-slate-700"><IndianRupee size={11} />{Number(drive.packageLPA).toFixed(2)} LPA</span> : null}
      </div>
    </button>
  );
}

function CampaignItem({ campaign }) {
  const status = String(campaign.status || 'UNKNOWN').toUpperCase();
  const statusStyles = {
    SENT: 'bg-emerald-50 text-emerald-700',
    COMPLETED: 'bg-emerald-50 text-emerald-700',
    FAILED: 'bg-rose-50 text-rose-700',
    SENDING: 'bg-blue-50 text-blue-700',
    PROCESSING: 'bg-blue-50 text-blue-700',
    DRAFT: 'bg-slate-100 text-slate-600',
    SCHEDULED: 'bg-amber-50 text-amber-800',
  };
  const recipientCount = Number(campaign.recipientCount) || 0;
  const sentCount = Number(campaign.sentCount) || 0;
  const failedCount = Number(campaign.failedCount) || 0;

  return (
    <div className="rounded-md border border-slate-200 p-3">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 flex-1 truncate text-xs font-semibold text-dkte-dark" title={campaign.subject || 'Email campaign'}>{campaign.subject || 'Email campaign'}</p>
        <span className={`shrink-0 rounded px-2 py-1 text-[9px] font-bold uppercase ${statusStyles[status] || 'bg-slate-100 text-slate-600'}`}>{status.replace(/_/g, ' ')}</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-500">
        <span>{formatNumber(recipientCount)} recipients</span>
        <span className="text-emerald-700">{formatNumber(sentCount)} sent</span>
        <span className={failedCount ? 'text-rose-700' : ''}>{formatNumber(failedCount)} failed</span>
      </div>
    </div>
  );
}

export default function TpoDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [drives, setDrives] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drivesLoading, setDrivesLoading] = useState(true);
  const [campaignsLoading, setCampaignsLoading] = useState(true);
  const [overviewError, setOverviewError] = useState('');
  const [drivesError, setDrivesError] = useState('');
  const [campaignsError, setCampaignsError] = useState('');
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setDrivesLoading(true);
    setCampaignsLoading(true);
    setOverviewError('');
    setDrivesError('');
    setCampaignsError('');

    const [overviewResult, ongoingResult, upcomingResult, campaignsResult] = await Promise.allSettled([
      getDashboardOverviewApi(),
      apiClient('/drives?status=ONGOING&limit=5&sortBy=driveDate&sortOrder=asc'),
      apiClient('/drives?status=UPCOMING&limit=5&sortBy=driveDate&sortOrder=asc'),
      apiClient('/email-campaigns'),
    ]);

    if (overviewResult.status === 'fulfilled') {
      const result = overviewResult.value;
      if (result?.success && result.data) {
        setOverview(result.data);
      } else {
        setOverviewError(result?.message || 'Dashboard overview data is unavailable.');
      }
    } else {
      setOverviewError(overviewResult.reason?.message || 'Unable to load dashboard overview.');
    }

    const getDriveRows = (result) => {
      if (result.status !== 'fulfilled') return [];
      const payload = result.value;
      if (Array.isArray(payload?.data)) return payload.data;
      if (Array.isArray(payload?.data?.data)) return payload.data.data;
      return Array.isArray(payload) ? payload : [];
    };
    const ongoingRows = getDriveRows(ongoingResult);
    const upcomingRows = getDriveRows(upcomingResult);
    const driveFailures = [ongoingResult, upcomingResult].filter((result) => result.status === 'rejected');
    const uniqueDrives = new Map();
    [...ongoingRows, ...upcomingRows].forEach((drive, index) => {
      const key = drive.id ?? `${drive.company?.name || drive.companyName || 'drive'}-${drive.driveDate || index}`;
      if (!uniqueDrives.has(key)) uniqueDrives.set(key, drive);
    });
    const combinedDrives = [...uniqueDrives.values()].sort((a, b) => {
      const aTime = a.driveDate ? new Date(a.driveDate).getTime() : Number.MAX_SAFE_INTEGER;
      const bTime = b.driveDate ? new Date(b.driveDate).getTime() : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });
    setDrives(combinedDrives);
    if (driveFailures.length) {
      setDrivesError(driveFailures.map((result) => result.reason?.message || 'Unable to load drives.').join(' '));
    }

    if (campaignsResult.status === 'fulfilled') {
      const result = campaignsResult.value;
      const campaignRows = Array.isArray(result?.data)
        ? result.data
        : Array.isArray(result?.data?.data)
          ? result.data.data
          : [];
      setCampaigns(campaignRows.slice(0, 3));
    } else {
      setCampaignsError(campaignsResult.reason?.message || 'Unable to load email campaigns.');
    }

    if (overviewResult.status === 'fulfilled' && overviewResult.value?.success && overviewResult.value?.data) {
      setLastUpdated(new Date());
    }
    setLoading(false);
    setDrivesLoading(false);
    setCampaignsLoading(false);
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const departments = useMemo(() => {
    return [...(overview?.departmentSummaries || [])].sort(
      (a, b) => (Number(b.placementPercentage) || 0) - (Number(a.placementPercentage) || 0),
    );
  }, [overview]);

  const ongoingDrives = Number(overview?.ongoingDrives) || 0;
  const upcomingDrives = Number(overview?.upcomingDrives) || 0;
  const placedStudents = Number(overview?.placedStudents) || 0;
  const unplacedStudents = Number(overview?.unplacedStudents) || 0;
  const placementPercentage = Number(overview?.placementPercentage) || 0;

  const greetingName = user?.name?.trim()?.split(' ')[0] || 'there';
  const updatedLabel = lastUpdated
    ? lastUpdated.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    : '—';

  return (
    <main className="flex-1 min-w-0 bg-dkte-canvas text-dkte-dark">
      <header className="sticky top-14 z-10 -mx-4 border-b border-dkte-border bg-white px-4 md:top-0 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-xs text-slate-400">
            <span className="hidden sm:inline">Placement Operations</span>
            <ChevronRight size={13} className="hidden sm:block" />
            <span className="font-semibold text-slate-700">Overview</span>
          </div>
          <button type="button" onClick={() => navigate('/drives')} className="inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded-md bg-dkte-gold px-3 text-xs font-extrabold text-dkte-dark transition-colors hover:bg-dkte-gold-hover focus:outline-none focus:ring-2 focus:ring-dkte-gold-hover focus:ring-offset-2 sm:px-4">
            <span className="text-base leading-none">+</span> New Placement Drive
          </button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1600px] space-y-6 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
        <section className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Good day, {greetingName}</p>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-dkte-dark sm:text-2xl">Institutional Placement Operations</h1>
            <p className="mt-1 text-xs leading-5 text-slate-500 sm:text-sm">Student placements, department performance and recruitment activity across DKTE.</p>
          </div>
          <div className="flex items-center gap-3 self-start rounded-md border border-dkte-border bg-white px-3 py-2 sm:self-auto">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Last refreshed</p>
              <p className="mt-0.5 text-xs font-bold text-dkte-dark">{updatedLabel}</p>
            </div>
            <button type="button" onClick={loadDashboard} disabled={loading || drivesLoading || campaignsLoading} aria-label="Refresh dashboard" title="Refresh dashboard" className="rounded-md p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-dkte-dark disabled:cursor-not-allowed disabled:opacity-50">
              <RefreshCw size={15} className={loading || drivesLoading || campaignsLoading ? 'animate-spin' : ''} />
            </button>
          </div>
        </section>

        {/* KPI cards */}
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Executive snapshot</p>
              <h2 className="mt-1 text-sm font-bold text-dkte-dark">Placement at a glance</h2>
            </div>
            <span className="hidden items-center gap-1.5 text-[10px] font-medium text-slate-400 sm:inline-flex"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Placement database</span>
          </div>
          {overviewError && overview ? (
            <div role="status" className="mb-3 flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"><AlertCircle size={15} className="mt-0.5 shrink-0" />Dashboard refresh failed: {overviewError}. Showing the last successfully loaded data.</div>
          ) : null}
          {loading && !overview ? <LoadingBlock /> : overviewError && !overview ? (
            <div className="rounded-md border border-rose-200 bg-rose-50 p-5">
              <div className="flex items-start gap-3"><AlertCircle className="mt-0.5 text-rose-600" size={18} /><div className="min-w-0 flex-1"><p className="text-sm font-bold text-rose-900">Dashboard data could not be loaded</p><p className="mt-1 text-xs text-rose-700">{overviewError}</p><button type="button" onClick={loadDashboard} className="mt-3 text-xs font-bold text-rose-900 underline underline-offset-4">Try again</button></div></div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
              <MetricCard title="Total Registered" value={formatNumber(overview?.totalStudents)} note="Students registered in the placement database" icon={GraduationCap} accent="gold" />
              <MetricCard title="Placed Students" value={formatNumber(overview?.placedStudents)} note={`${formatPercent(overview?.placementPercentage)} overall placement rate`} icon={Award} accent="green" />
              <MetricCard title="Unplaced" value={formatNumber(overview?.unplacedStudents)} note="Students not currently marked as placed" icon={Users} accent="blue" />
              <MetricCard title="Average Package" value={packageFormat(overview?.averagePackage)} note="Average CTC among placed students" icon={IndianRupee} accent="purple" />
              <MetricCard title="Highest Package" value={packageFormat(overview?.highestPackage)} note="Highest recorded CTC in current data" icon={Target} accent="gold" />
              <MetricCard title="Active Drives" value={formatNumber(ongoingDrives + upcomingDrives)} note={`${formatNumber(ongoingDrives)} ongoing · ${formatNumber(upcomingDrives)} upcoming`} icon={BriefcaseBusiness} accent="slate" />
            </div>
          )}
        </section>

        {/* Middle intelligence tier */}
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
          <article className="rounded-md border border-dkte-border bg-white p-5 xl:col-span-4">
              <SectionHeading eyebrow="Placement intelligence" title="Placement progress" />
              {overview ? <PlacementDonut placed={placedStudents} unplaced={unplacedStudents} percentage={placementPercentage} /> : (
                <div className="flex min-h-[180px] items-center justify-center text-xs text-slate-400">Waiting for placement data…</div>
              )}
              <div className="mt-5 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/80 p-3">
                <ShieldCheck size={16} className="mt-0.5 shrink-0 text-amber-700" />
                <p className="text-[11px] leading-5 text-amber-900"><span className="font-bold">Clause 4.2 · Placement Lockdown.</span> Students marked SELECTED or OFFER_ACCEPTED are counted as placed. Ensure selected PRNs are locked from subsequent standard campus drives.</p>
              </div>
          </article>

          <article className="rounded-md border border-dkte-border bg-white p-5 xl:col-span-4">
              <SectionHeading eyebrow="Branch-wise insights" title="Department performance" action="Student directory" onAction={() => navigate('/students')} />
              <DepartmentPerformance departments={departments} />
              {departments.length > 0 ? <div className="mt-4 border-t border-slate-100 pt-3 text-[10px] text-slate-400">All departments are included in this view.</div> : null}
          </article>

          <article className="rounded-md border border-dkte-border bg-white p-5 xl:col-span-4">
              <SectionHeading eyebrow="Recruitment calendar" title="Ongoing & upcoming drives" action="All drives" onAction={() => navigate('/drives')} />
              <div className="mb-3 grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-emerald-50 px-3 py-2.5 ring-1 ring-emerald-100"><p className="text-[10px] font-semibold text-emerald-700">Ongoing now</p><p className="mt-1 text-xl font-bold text-emerald-900 tabular-nums">{formatNumber(ongoingDrives)}</p></div>
                <div className="rounded-lg bg-amber-50 px-3 py-2.5 ring-1 ring-amber-100"><p className="text-[10px] font-semibold text-amber-800">Upcoming</p><p className="mt-1 text-xl font-bold text-amber-950 tabular-nums">{formatNumber(upcomingDrives)}</p></div>
              </div>
              {drivesLoading ? (
                <div className="space-y-2"><div className="h-20 animate-pulse rounded-lg bg-slate-100" /><div className="h-20 animate-pulse rounded-lg bg-slate-100" /></div>
              ) : drives.length ? (
                <div className="space-y-2">{drives.slice(0, 5).map((drive) => <DriveItem key={drive.id} drive={drive} onClick={() => navigate('/drives')} />)}</div>
              ) : (
                <EmptyState title="No active or upcoming drives" message="Published recruitment drives will appear here." action="Create a placement drive" onAction={() => navigate('/drives')} />
              )}
              {drivesError ? <p role="status" className="mt-3 text-[10px] leading-4 text-amber-700">Some drive information could not be refreshed: {drivesError}</p> : null}
            </article>
        </section>

        {/* Operational tier */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <article className="rounded-md border border-dkte-border bg-white p-5 lg:col-span-7">
            <SectionHeading eyebrow="Daily workflow" title="Quick actions" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => navigate('/drives')} className="group flex items-center gap-3 rounded-md border border-[#F1D66A] bg-[#FFF9DE] p-4 text-left transition-colors hover:border-[#D8AC00] hover:bg-[#FFF4C2]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-dkte-gold text-dkte-dark "><BriefcaseBusiness size={19} /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-dkte-dark">Create Drive</span><span className="mt-1 block text-[11px] text-slate-600">Start a new placement opportunity</span></span><ArrowRight size={16} className="shrink-0 text-slate-500 " />
              </button>
              <button type="button" onClick={() => navigate('/companies')} className="group flex items-center gap-3 rounded-md border border-slate-200 bg-white p-4 text-left transition-colors hover:border-slate-300 hover:bg-slate-50">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 "><Building2 size={19} /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-dkte-dark">Add Company</span><span className="mt-1 block text-[11px] text-slate-500">Register a recruiting partner</span></span><ArrowRight size={16} className="shrink-0 text-slate-400 " />
              </button>
              <button type="button" onClick={() => navigate('/students')} className="group flex items-center gap-3 rounded-md border border-slate-200 bg-white p-4 text-left transition-colors hover:border-slate-300 hover:bg-slate-50">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 "><Users size={19} /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-dkte-dark">Manage Students</span><span className="mt-1 block text-[11px] text-slate-500">Review profiles and eligibility data</span></span><ArrowRight size={16} className="shrink-0 text-slate-400 " />
              </button>
              <button type="button" onClick={() => navigate('/analytics')} className="group flex items-center gap-3 rounded-md border border-slate-200 bg-white p-4 text-left transition-colors hover:border-slate-300 hover:bg-slate-50">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-700 "><BarChart3 size={19} /></span>
                <span className="min-w-0 flex-1"><span className="block text-sm font-bold text-dkte-dark">View Analytics</span><span className="mt-1 block text-[11px] text-slate-500">Explore detailed placement reports</span></span><ArrowRight size={16} className="shrink-0 text-slate-400 " />
              </button>
            </div>
          </article>

          <article className="rounded-md border border-dkte-border bg-white p-5 lg:col-span-5">
            <SectionHeading eyebrow="Institutional communication" title="Recent email campaigns" />
            {campaignsLoading ? (
              <div className="space-y-2"><div className="h-16 animate-pulse rounded-md bg-slate-100" /><div className="h-16 animate-pulse rounded-md bg-slate-100" /></div>
            ) : campaigns.length ? (
              <>
                <div className="space-y-2">{campaigns.map((campaign, index) => <CampaignItem key={campaign.id ?? `${campaign.subject || 'campaign'}-${index}`} campaign={campaign} />)}</div>
                {campaignsError ? <p role="status" className="mt-3 text-[10px] leading-4 text-amber-700">Campaign refresh failed: {campaignsError}. Showing the last loaded campaigns.</p> : null}
              </>
            ) : campaignsError ? (
              <div role="status" className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs leading-5 text-amber-900">Campaign information could not be loaded: {campaignsError}</div>
            ) : (
              <EmptyState title="No email campaigns yet" message="Recent placement communication campaigns will appear here." />
            )}
          </article>
        </section>

        {/* Footer */}
        <footer className="flex flex-col gap-2 border-t border-slate-200 pt-4 text-[10px] text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <span>DKTE Society&apos;s Textile &amp; Engineering Institute · Training &amp; Placement Cell</span>
          <span className="inline-flex items-center gap-1.5"><CheckCircle2 size={12} className="text-emerald-600" /> Institutional placement console</span>
        </footer>

      </div>
    </main>
  );
}