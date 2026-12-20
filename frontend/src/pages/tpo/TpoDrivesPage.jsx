import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  ChevronRight,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { getAllDrivesApi } from "../../api/drives";
import { getDashboardOverviewApi } from "../../api/students";
import {
  DRIVE_STATUS_META,
  formatCTC,
  formatDriveDate,
  getInitials,
} from "../../utils/drives";
import { ConsolePageHeader, ConsoleButton, ConsoleMetrics, ConsoleFilterTabs, ConsoleSearch } from "../../components/console/ConsoleUI";
import Pagination from "./student-directory/Pagination";
import CreateDriveModal from "./drives/CreateDriveModal";
import BulkPrnPasteModal from "./drives/BulkPrnPasteModal";

const STATUS_TABS = [
  { key: "all", label: "All Drives" },
  { key: "ONGOING", label: "Ongoing" },
  { key: "UPCOMING", label: "Upcoming" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
];

export default function TpoDrivesPage() {
  const navigate = useNavigate();

  const [drives, setDrives] = useState([]);
  const [overviewStats, setOverviewStats] = useState({
    activeDrives: 0,
    upcomingDrives: 0,
    placedStudents: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeTab, setActiveTab] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  const [searchQuery, setSearchQuery] = useState("");
  const [ctcRange, setCtcRange] = useState("all");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSelectionModalOpen, setIsSelectionModalOpen] = useState(false);
  const loadSequenceRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadDrives = useCallback(async () => {
    const seq = ++loadSequenceRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const [drivesRes, overviewRes] = await Promise.all([
        getAllDrivesApi({ sortBy: "createdAt", sortOrder: "desc" }),
        getDashboardOverviewApi().catch(() => null),
      ]);
      if (!mountedRef.current || seq !== loadSequenceRef.current) return;

      const drivesList = (drivesRes.data || []).map((drive) => ({
        ...drive,
        selectionsCount: drive.selectionsCount ?? null,
      }));
      setDrives(drivesList);

      const ongoingCount = drivesList.filter((d) => d.status === "ONGOING").length;
      const upcomingCount = drivesList.filter((d) => d.status === "UPCOMING").length;
      setOverviewStats({
        activeDrives: ongoingCount,
        upcomingDrives: upcomingCount,
        placedStudents: overviewRes?.data?.placedStudents ?? null,
      });
    } catch (err) {
      if (mountedRef.current && seq === loadSequenceRef.current) {
        setError(err.message || "Failed to load placement drives.");
      }
    } finally {
      if (mountedRef.current && seq === loadSequenceRef.current) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadDrives();
  }, [loadDrives]);

  const statusCounts = useMemo(() => {
    const counts = { all: drives.length, ONGOING: 0, UPCOMING: 0, COMPLETED: 0, CANCELLED: 0 };
    for (const d of drives) {
      if (counts[d.status] !== undefined) counts[d.status] += 1;
    }
    return counts;
  }, [drives]);

  const filteredDrives = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return drives.filter((drive) => {
      if (activeTab !== "all" && drive.status !== activeTab) return false;
      if (q) {
        const hay = `${drive.title || ""} ${drive.companyName || drive.company?.name || ""} ${
          drive.jobRoleTitle || drive.jobRole?.title || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      const ctc = Number(drive.packageLPA) || 0;
      if (ctcRange === "high" && ctc <= 10) return false;
      if (ctcRange === "mid" && (ctc < 6 || ctc > 10)) return false;
      if (ctcRange === "low" && ctc >= 6) return false;
      return true;
    });
  }, [drives, activeTab, searchQuery, ctcRange]);

  const totalPages = Math.max(1, Math.ceil(filteredDrives.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const visibleDrives = filteredDrives.slice((safePage - 1) * pageSize, safePage * pageSize);

  const upcomingCompanies = useMemo(
    () =>
      drives
        .filter((d) => d.status === "UPCOMING")
        .map((d) => d.companyName || d.company?.name)
        .filter(Boolean)
        .slice(0, 3),
    [drives]
  );

  return (
    <main className="console-page">
      <ConsolePageHeader title="Placement drives" breadcrumbs={[{ label: "Placement drives" }]} description="Manage recruitment schedules, student eligibility and official selections." busy={isLoading} actions={<>
        <ConsoleButton onClick={loadDrives} disabled={isLoading}>Refresh drives</ConsoleButton>
        <ConsoleButton disabled={isLoading || !drives.some(drive => drive.status !== "CANCELLED")} onClick={() => setIsSelectionModalOpen(true)}>Preview &amp; record selections</ConsoleButton>
        <ConsoleButton variant="primary" onClick={() => setIsCreateModalOpen(true)}><Plus className="h-4 w-4" />Create drive</ConsoleButton>
      </>} />
      {error && (
        <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error}</span><button type="button" onClick={loadDrives} disabled={isLoading} className="underline">Retry</button>
        </div>
      )}

      <ConsoleMetrics items={[
        { label: "Ongoing drives", value: overviewStats.activeDrives, description: "Recruitment drives currently in progress" },
        { label: "Upcoming drives", value: overviewStats.upcomingDrives, description: upcomingCompanies.join(", ") || "No upcoming visits scheduled" },
        { label: "Placed students", value: overviewStats.placedStudents ?? "—", description: overviewStats.placedStudents == null ? "Placement totals unavailable; refresh to retry" : "Active students with selected or accepted offers", tone: "success" },
      ]} footer={`${drives.length} recruitment drives in the placement console`} />

      <section className="console-section p-4 space-y-4">
        <ConsoleFilterTabs label="Filter drives by status" items={STATUS_TABS.map(tab => ({ ...tab, count: statusCounts[tab.key] }))} value={activeTab} onChange={value => { setActiveTab(value); setCurrentPage(1); }} />
        <div className="console-filter-controls">
          <div className="flex flex-wrap items-center gap-2">
            <ConsoleSearch label="Search placement drives" value={searchQuery} onChange={value => { setSearchQuery(value); setCurrentPage(1); }} placeholder="Search company or role…" />

            <select
              value={ctcRange}
              onChange={(e) => { setCtcRange(e.target.value); setCurrentPage(1); }}
              aria-label="Filter drives by CTC"
              className="console-select"
            >
              <option value="all">CTC: All Packages</option>
              <option value="high">&gt; ₹10.00 LPA</option>
              <option value="mid">₹6.00 – ₹10.00 LPA</option>
              <option value="low">&lt; ₹6.00 LPA</option>
            </select>
          </div>

          <span className="text-xs text-gray-500 tabular-nums">
            Showing {filteredDrives.length} of {drives.length} drives
          </span>
        </div>

        <div className="console-table-wrap">
          <table className="console-table">
            <thead>
              <tr className="bg-slate-50 text-gray-600 font-semibold border-b border-[#E5E7EB]">
                <th className="py-2.5 px-3">COMPANY &amp; ROLE</th>
                <th className="py-2.5 px-3">DRIVE DATE &amp; VENUE</th>
                <th className="py-2.5 px-3 text-right">PACKAGE (CTC)</th>
                <th className="py-2.5 px-3 text-right">SELECTIONS</th>
                <th className="py-2.5 px-3">STATUS</th>
                <th className="py-2.5 px-3 text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {isLoading ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-gray-500">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-[#111827]" />
                    <span>Loading placement drives...</span>
                  </td>
                </tr>
              ) : filteredDrives.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-12 text-center text-gray-500">
                    {drives.length === 0
                      ? "No placement drives created yet."
                      : "No placement drives match your current filters."}
                    <div className="mt-3">
                      {drives.length === 0 ? (
                        <ConsoleButton variant="primary" onClick={() => setIsCreateModalOpen(true)}>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Create drive</span>
                        </ConsoleButton>
                      ) : (
                        <ConsoleButton
                          onClick={() => {
                            setActiveTab("all");
                            setSearchQuery("");
                            setCtcRange("all");
                          }}
                        >
                          Clear filters
                        </ConsoleButton>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                visibleDrives.map((drive) => {
                  const companyName = drive.companyName || drive.company?.name || "Company";
                  const roleTitle = drive.jobRoleTitle || drive.jobRole?.title || drive.title;
                  const statusMeta = DRIVE_STATUS_META[drive.status] || DRIVE_STATUS_META.UPCOMING;

                  return (
                    <tr
                      key={drive.id}
                      onClick={() => navigate(`/drives/${drive.id}`)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded bg-[#111827] text-[#FECC00] font-bold text-xs flex items-center justify-center shrink-0 border border-gray-700">
                            {getInitials(companyName)}
                          </div>
                          <div>
                            <span className="font-bold text-[#111827] block">{companyName}</span>
                            <span className="text-gray-500 text-[11px]">{roleTitle}</span>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono">
                        <span className="block font-medium text-[#111827]">
                          {formatDriveDate(drive.driveDate)}
                        </span>
                        <span className="text-gray-500 text-[11px] font-sans">
                          {drive.venue || "Venue TBD"}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#111827] tabular-nums">
                        {formatCTC(drive.packageLPA)}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#111827] tabular-nums">
                        <span title={drive.selectionsCount == null ? "Selection counts unavailable; refresh to retry" : "Active official selections, including declined offers"}>{drive.selectionsCount ?? "—"}</span>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusMeta.badgeClass}`}
                        >
                          <span aria-hidden="true" className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/drives/${drive.id}`);
                          }}
                          className="console-button console-button-secondary"
                        >
                          <span>Open Drive</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Pagination currentPage={safePage} totalPages={totalPages} totalItems={filteredDrives.length} pageSize={pageSize} onPageChange={setCurrentPage} recordLabel="drives" />

      {isSelectionModalOpen && <BulkPrnPasteModal isOpen onClose={() => setIsSelectionModalOpen(false)} drives={drives} onSaved={loadDrives} />}

      {isCreateModalOpen && (
        <CreateDriveModal
          isOpen
          onClose={() => setIsCreateModalOpen(false)}
          onDriveCreated={(newDrive) => {
            if (newDrive?.id) {
              navigate(`/drives/${newDrive.id}`);
            } else {
              loadDrives();
            }
          }}
        />
      )}
    </main>
  );
}

export default function TpoDrivesPage() {
  const [drives, setDrives] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, total: 0, totalPages: 1 });
  const [counts, setCounts] = useState({ total: 0, ongoing: 0, upcoming: 0, completed: 0 });
  const [activeTab, setActiveTab] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("asc");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [selectedDrive, setSelectedDrive] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [page, setPage] = useState(1);

  const loadCounts = useCallback(async () => {
    const statuses = ["ONGOING", "UPCOMING", "COMPLETED"];
    const results = await Promise.allSettled([
      apiClient("/drives?page=1&limit=1"),
      ...statuses.map((status) => apiClient(`/drives?status=${status}&page=1&limit=1`)),
    ]);
    const next = { total: 0, ongoing: 0, upcoming: 0, completed: 0 };
    if (results[0].status === "fulfilled") next.total = Number(results[0].value?.pagination?.total || 0);
    results.slice(1).forEach((result, index) => {
      if (result.status !== "fulfilled") return;
      next[["ongoing", "upcoming", "completed"][index]] = Number(result.value?.pagination?.total || 0);
    });
    setCounts(next);
  }, []);

  const loadDrives = useCallback(async ({ quiet = false } = {}) => {
    if (quiet) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE), sortBy: "driveDate", sortOrder });
      if (activeTab !== "ALL") query.set("status", activeTab);
      if (search) query.set("search", search);
      const [result] = await Promise.all([apiClient(`/drives?${query.toString()}`), loadCounts()]);
      setDrives(rowsFrom(result));
      setPagination(result?.pagination || { page, total: rowsFrom(result).length, totalPages: 1 });
    } catch (err) {
      setError(err.message || "Unable to load recruitment drives.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, loadCounts, page, search, sortOrder]);

  useEffect(() => { loadDrives(); }, [loadDrives]);
  useEffect(() => { setPage(1); }, [activeTab, search, sortOrder]);

  const openDrive = async (drive) => {
    setDetailLoading(true);
    try {
      const result = await apiClient(`/drives/${drive.id}`);
      setSelectedDrive(result?.data || drive);
    } catch (err) {
      setError(err.message || "Unable to load drive details.");
      setSelectedDrive(drive);
    } finally {
      setDetailLoading(false);
    }
  };

  const changeStatus = async (driveId, status) => {
    setStatusBusy(true);
    try {
      const result = await apiClient(`/drives/${driveId}/status`, { method: "PATCH", body: { status } });
      const updated = result?.data;
      setSelectedDrive((current) => current?.id === driveId ? { ...current, ...(updated || {}), status } : current);
      await loadDrives({ quiet: true });
    } catch (err) {
      setError(err.message || "Unable to update drive status.");
    } finally {
      setStatusBusy(false);
    }
  };

  const handleSearch = (event) => { event.preventDefault(); setPage(1); setSearch(searchInput.trim()); };
  const totalPages = Math.max(1, Number(pagination.totalPages || 1));
  const visibleStart = pagination.total ? (page - 1) * PAGE_SIZE + 1 : 0;
  const visibleEnd = Math.min(page * PAGE_SIZE, Number(pagination.total || drives.length));
  const thisWeekCount = useMemo(() => drives.filter((drive) => {
    if (!drive.driveDate) return false;
    const date = new Date(drive.driveDate);
    const now = new Date();
    const end = new Date(now); end.setDate(now.getDate() + 7);
    return date >= now && date <= end;
  }).length, [drives]);

  return (
    <main className="flex-1 min-w-0 bg-dkte-canvas">
      <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-dkte-border bg-white px-4 py-3 sm:px-6 lg:px-8">
        <div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">DKTE Placement Console <span className="px-1 text-slate-300">•</span> Placement Season</p><h1 className="mt-0.5 text-lg font-bold tracking-tight text-dkte-dark">Recruitment Drives</h1></div>
        <button type="button" onClick={() => setShowCreate(true)} className="inline-flex shrink-0 items-center gap-2 rounded bg-dkte-gold px-3.5 py-2 text-xs font-bold text-dkte-dark hover:bg-dkte-gold-hover"><Plus size={15} /> Post New Drive</button>
      </header>

      <div className="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div><p className="max-w-2xl text-sm text-slate-600">Manage campus recruitment schedules, shortlists, and student application pipelines.</p><div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500"><span className="inline-flex items-center gap-1"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Live drive records</span><span>·</span><span>Updated from placement records</span></div></div>
          <div className="flex items-center gap-2"><button type="button" onClick={() => loadDrives({ quiet: true })} disabled={refreshing || loading} className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"><RefreshCw size={13} className={refreshing ? "animate-spin" : ""} /> Refresh</button></div>
        </div>

        {error && <div role="alert" className="flex items-start gap-2 rounded border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"><CircleAlert size={15} className="mt-0.5 shrink-0" /><span className="flex-1">{error}</span><button type="button" onClick={() => setError("")} aria-label="Dismiss error"><X size={14} /></button></div>}

        <section aria-label="Drive summary" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Metric label="Total Drives" value={counts.total} note="All active lifecycle records" icon={BriefcaseBusiness} />
          <Metric label="Active Now" value={counts.ongoing} note="Recruitment currently in progress" icon={Activity} />
          <Metric label="Upcoming Drives" value={counts.upcoming} note="Scheduled recruitment activity" icon={CalendarDays} />
          <Metric label="This Week" value={thisWeekCount} note="Scheduled in the next seven days on this page" icon={Clock3} />
        </section>

        <section className="overflow-hidden rounded border border-dkte-border bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-4 pt-3 sm:px-5">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1" role="tablist" aria-label="Filter drives by status">
              {STATUS_TABS.map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} className={`border-b-2 px-1 pb-3 pt-1 text-xs font-semibold transition-colors ${activeTab === tab.id ? "border-dkte-gold text-dkte-dark" : "border-transparent text-slate-500 hover:text-slate-800"}`}>{tab.label}{tab.id === "ONGOING" ? <span className="ml-1.5 tabular-nums text-slate-400">({counts.ongoing})</span> : tab.id === "UPCOMING" ? <span className="ml-1.5 tabular-nums text-slate-400">({counts.upcoming})</span> : tab.id === "COMPLETED" ? <span className="ml-1.5 tabular-nums text-slate-400">({counts.completed})</span> : <span className="ml-1.5 tabular-nums text-slate-400">({counts.total})</span>}</button>)}
            </div>
            <form onSubmit={handleSearch} className="flex flex-col gap-2 pb-4 sm:flex-row sm:items-center">
              <label className="relative min-w-0 flex-1"><span className="sr-only">Search drives</span><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search by company, role, venue or drive title" className="h-9 w-full rounded border border-slate-300 bg-white pl-9 pr-3 text-xs outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200" /></label>
              <div className="flex gap-2"><button type="submit" disabled={!searchInput.trim() && !search} className="rounded bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40">Search</button><button type="button" onClick={() => { setSearchInput(""); setSearch(""); }} disabled={!searchInput && !search} className="rounded border border-slate-300 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Clear</button><button type="button" onClick={() => setSortOrder((current) => current === "asc" ? "desc" : "asc")} className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"><ArrowUpDown size={13} /> Date {sortOrder === "asc" ? "↑" : "↓"}</button></div>
            </form>
          </div>

          {loading ? <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle size={18} className="animate-spin" /> Loading recruitment drives…</div> : drives.length === 0 ? <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center"><span className="flex h-11 w-11 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-500"><BriefcaseBusiness size={20} /></span><h3 className="mt-3 text-sm font-bold text-slate-800">No recruitment drives found</h3><p className="mt-1 max-w-sm text-xs text-slate-500">Try another search or status filter, or create a new placement drive.</p><button type="button" onClick={() => setShowCreate(true)} className="mt-4 inline-flex items-center gap-2 rounded bg-dkte-gold px-3 py-2 text-xs font-bold text-dkte-dark hover:bg-dkte-gold-hover"><Plus size={14} /> Post New Drive</button></div> : <>
            <div className="overflow-x-auto"><table className="w-full min-w-[980px] border-collapse text-left"><thead className="bg-slate-50"><tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500"><th className="px-4 py-3 sm:px-5">Company & role</th><th className="px-4 py-3">Drive date & venue</th><th className="px-4 py-3">Compensation</th><th className="px-4 py-3">Recruitment stage</th><th className="px-4 py-3">Student pool</th><th className="px-4 py-3 text-right">Action</th></tr></thead><tbody className="divide-y divide-slate-100">{drives.map((drive) => <tr key={drive.id} className="align-middle hover:bg-slate-50/70"><td className="px-4 py-3.5 sm:px-5"><div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-700">{(drive.company?.name || drive.companyName || "CO").split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase()}</span><div className="min-w-0"><p className="max-w-[230px] truncate text-xs font-bold text-dkte-dark">{drive.company?.name || drive.companyName || "Company"}</p><p className="mt-1 max-w-[230px] truncate text-[11px] text-slate-600">{drive.jobRole?.title || drive.jobRoleTitle || drive.title || "Role not specified"}</p><p className="mt-1 text-[10px] text-slate-400">{(drive.eligibleDepartments || []).map((item) => item.code || item.name).join(", ") || "Branch criteria not specified"}</p></div></div></td><td className="px-4 py-3.5"><p className="whitespace-nowrap text-xs font-semibold tabular-nums text-slate-800">{formatDate(drive.driveDate)}</p><p className="mt-1 max-w-[180px] truncate text-[10px] text-slate-500">{drive.venue || "Venue not announced"}</p></td><td className="px-4 py-3.5"><p className="whitespace-nowrap text-xs font-bold tabular-nums text-slate-800">₹{Number(drive.packageLPA || 0).toFixed(2)} LPA</p><p className="mt-1 text-[10px] text-slate-500">Package</p></td><td className="px-4 py-3.5"><DriveStatus status={drive.status} /></td><td className="px-4 py-3.5"><p className="text-xs font-semibold tabular-nums text-slate-800">{drive.participationsCount ?? drive._count?.participations ?? "—"} <span className="font-normal text-slate-500">applicants</span></p><p className="mt-1 text-[10px] text-slate-500">{drive.selectionsCount ?? drive._count?.selections ?? 0} selected</p></td><td className="px-4 py-3.5 text-right"><button type="button" onClick={() => openDrive(drive)} className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-2.5 py-1.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"><Eye size={12} /> Manage</button></td></tr>)}</tbody></table></div>
            <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5"><span>Showing <strong className="font-semibold text-slate-700 tabular-nums">{visibleStart}–{visibleEnd}</strong> of <strong className="font-semibold text-slate-700 tabular-nums">{pagination.total || drives.length}</strong> drives</span><div className="flex items-center gap-2"><button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"><ChevronLeft size={13} /> Previous</button><span className="tabular-nums">Page {page} of {totalPages}</span><button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">Next <ChevronRight size={13} /></button></div></div>
          </>}
        </section>
      </div>
      {showCreate && <DriveForm onClose={() => setShowCreate(false)} onCreated={() => { setPage(1); setActiveTab("ALL"); setSearch(""); setSearchInput(""); loadDrives({ quiet: true }); }} />}
      {selectedDrive && <DriveDetails drive={selectedDrive} onClose={() => setSelectedDrive(null)} onStatusChange={changeStatus} busy={statusBusy} />}
      {detailLoading && <div className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-2 rounded border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600"><LoaderCircle size={14} className="animate-spin" /> Loading drive details…</div>}
    </main>
  );
}
