import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowUpDown, Plus, RefreshCw } from "lucide-react";
import { getAllDrivesApi, getDrivePageApi, getDrivesApi } from "../../api/drives";
import { getDashboardOverviewApi } from "../../api/students";
import { formatCTC, formatDriveDate, getInitials } from "../../utils/drives";
import { ConsoleButton, ConsoleEmptyState, ConsoleFilterTabs, ConsoleMetrics, ConsolePageHeader, ConsoleSearch, DriveStatusBadge } from "../../components/console/ConsoleUI";
import CreateDriveModal from "./drives/CreateDriveModal";
import EditDriveModal from "./drives/EditDriveModal";
import BulkPrnPasteModal from "./drives/BulkPrnPasteModal";
import Pagination from "./student-directory/Pagination";

const PAGE_SIZE = 20;
const STATUS_TABS = [
  { key: "ALL", label: "All drives", countKey: "total" },
  { key: "ONGOING", label: "Ongoing", countKey: "ongoing" },
  { key: "UPCOMING", label: "Upcoming", countKey: "upcoming" },
  { key: "COMPLETED", label: "Completed", countKey: "completed" },
  { key: "CANCELLED", label: "Cancelled", countKey: "cancelled" },
];

export default function TpoDrivesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [drives, setDrives] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 0 });
  const [counts, setCounts] = useState({});
  const [placedStudents, setPlacedStudents] = useState(null);
  const [activeTab, setActiveTab] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [sortOrder, setSortOrder] = useState("asc");
  const [ctcRange, setCtcRange] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showSelections, setShowSelections] = useState(false);
  const [editingDriveId, setEditingDriveId] = useState(null);
  const [feedback, setFeedback] = useState("");
  const [selectionDrives, setSelectionDrives] = useState([]);
  const [loadingSelectionDrives, setLoadingSelectionDrives] = useState(false);
  const requests = useRef({ revision: 0, summaryRevision: 0 }).current;
  const selectionRequests = useRef({ revision: 0 }).current;
  const showCreate = searchParams.get("create") === "1";

  const setShowCreate = (open) => {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      if (open) next.set("create", "1"); else next.delete("create");
      return next;
    }, { replace: true });
  };

  useEffect(() => {
    const trimmed = searchInput.trim();
    const timer = setTimeout(() => {
      setSearch(prev => {
        if (prev !== trimmed) setPage(1);
        return trimmed;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const loadSummary = useCallback(async () => {
    const version = ++requests.summaryRevision;
    const responses = await Promise.allSettled([
      getDashboardOverviewApi(),
      ...["ALL", "ONGOING", "UPCOMING", "COMPLETED", "CANCELLED"].map(status => getDrivesApi({ status, limit: 1 })),
    ]);
    if (version !== requests.summaryRevision) return;
    const [overview, ...totals] = responses;
    setPlacedStudents(overview.status === "fulfilled" ? overview.value.data?.placedStudents ?? null : null);
    setCounts(Object.fromEntries(["total", "ongoing", "upcoming", "completed", "cancelled"].map((key, i) => [key, totals[i].status === "fulfilled" ? totals[i].value.pagination?.total : null])));
  }, [requests]);

  const loadDrives = useCallback(async () => {
    const version = ++requests.revision;
    setLoading(true);
    setError("");
    try {
      const result = await getDrivePageApi({ page, limit: PAGE_SIZE, search, status: activeTab, ctcRange, sortBy: "driveDate", sortOrder });
      if (version !== requests.revision) return;
      const totalPages = result.pagination?.totalPages || 0;
      if (page > Math.max(1, totalPages)) { setPage(Math.max(1, totalPages)); return; }
      setDrives(result.data || []);
      setPagination(result.pagination || { total: 0, totalPages: 0 });
    } catch (err) {
      if (version !== requests.revision) return;
      setError(err.message || "Unable to load recruitment drives.");
    }
    if (version === requests.revision) setLoading(false);
  }, [page, search, activeTab, ctcRange, sortOrder, requests]);

  const refreshAll = useCallback(() => Promise.all([loadSummary(), loadDrives()]), [loadSummary, loadDrives]);

  useEffect(() => {
    loadSummary();
    return () => { requests.summaryRevision++; };
  }, [loadSummary, requests]);

  useEffect(() => {
    loadDrives();
    return () => { requests.revision++; };
  }, [loadDrives, requests]);
  useEffect(() => () => { selectionRequests.revision++; }, [selectionRequests]);

  const openSelections = async () => {
    const version = ++selectionRequests.revision;
    setLoadingSelectionDrives(true);
    try {
      const result = await getAllDrivesApi();
      if (version !== selectionRequests.revision) return;
      setSelectionDrives(result.data);
      setShowSelections(true);
    } catch (err) {
      if (version === selectionRequests.revision) setError(err.message || "Unable to load drives for selection review.");
    } finally {
      if (version === selectionRequests.revision) setLoadingSelectionDrives(false);
    }
  };
  const hasFilters = Boolean(search || activeTab !== "ALL" || ctcRange !== "all");
  const clearFilters = () => { setSearchInput(""); setSearch(""); setActiveTab("ALL"); setCtcRange("all"); setPage(1); };

  return <main className="console-page flex-1">
    <ConsolePageHeader title="Recruitment drives" breadcrumbs={[{ label: "Placement drives" }]} description="Manage recruitment schedules, eligibility, candidate rosters and selections." busy={loading} actions={<>
      <ConsoleButton onClick={openSelections} disabled={loadingSelectionDrives || !counts.total}>{loadingSelectionDrives ? "Loading drives…" : "Record selections"}</ConsoleButton>
      <ConsoleButton variant="primary" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" />Post new drive</ConsoleButton>
    </>} />
    <ConsoleMetrics items={[
      { label: "Total drives", value: counts.total ?? "—", description: "All recruitment records" },
      { label: "Ongoing", value: counts.ongoing ?? "—", description: "Recruitment in progress" },
      { label: "Upcoming", value: counts.upcoming ?? "—", description: "Scheduled recruitment" },
      { label: "Completed", value: counts.completed ?? "—", description: "Concluded recruitment" },
    ]} footer={placedStudents == null ? "Placed-student total unavailable; refresh to retry." : `${placedStudents} placed students across all drives`} />
    {error && <div role="alert" className="console-section border-rose-200 bg-rose-50 p-4 text-sm text-rose-800 flex flex-wrap items-center justify-between gap-3"><span>{error}</span><ConsoleButton onClick={refreshAll}>Retry</ConsoleButton></div>}
    {feedback && <p role="status" className="console-section border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">{feedback}</p>}
    <section className="console-section p-4 space-y-4" aria-label="Recruitment drives">
      <ConsoleFilterTabs label="Filter drives by status" items={STATUS_TABS.map(tab => ({ ...tab, count: counts[tab.countKey] ?? undefined }))} value={activeTab} onChange={value => { setActiveTab(value); setPage(1); }} />
      <div className="console-filter-controls">
        <ConsoleSearch label="Search drives" value={searchInput} onChange={setSearchInput} placeholder="Search company, role or drive…" />
        <div className="flex flex-wrap gap-2">
          <select aria-label="Filter drives by CTC" value={ctcRange} onChange={event => { setCtcRange(event.target.value); setPage(1); }} className="console-select">
            <option value="all">CTC: All packages</option>
            <option value="high">CTC: Above ₹10 LPA</option>
            <option value="mid">CTC: ₹6–10 LPA</option>
            <option value="low">CTC: Below ₹6 LPA</option>
          </select>
          {hasFilters && <ConsoleButton onClick={clearFilters}>Clear filters</ConsoleButton>}
          <ConsoleButton onClick={() => { setSortOrder(value => value === "asc" ? "desc" : "asc"); setPage(1); }}><ArrowUpDown className="h-4 w-4" />Date: {sortOrder === "asc" ? "earliest" : "latest"}</ConsoleButton>
          <ConsoleButton onClick={refreshAll} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</ConsoleButton>
        </div>
      </div>
      {loading ? <p role="status" className="py-12 text-center text-sm text-gray-500">Loading recruitment drives…</p> : error ? null : drives.length === 0 ? <ConsoleEmptyState title={hasFilters ? "No drives match your filters" : "No recruitment drives yet"} message={hasFilters ? "Clear the filters or try another company or role." : "Post a drive to set its schedule, eligibility and candidate roster."} actions={hasFilters ? <ConsoleButton onClick={clearFilters}>Clear filters</ConsoleButton> : <ConsoleButton onClick={() => setShowCreate(true)}>Post new drive</ConsoleButton>} /> : <>
        <div className="console-table-wrap">
          <table className="console-table min-w-[980px]">
            <thead><tr><th>Company &amp; role</th><th>Date &amp; venue</th><th>Compensation</th><th>Status</th><th>Student pool</th><th>Actions</th></tr></thead>
            <tbody>{drives.map(drive => <tr key={drive.id}>
              <td><div className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-gray-200 bg-slate-50 text-xs font-semibold">{getInitials(drive.company?.name || drive.companyName)}</span><div className="min-w-0"><Link to={`/drives/${drive.id}`} className="font-semibold text-gray-900 hover:underline">{drive.company?.name || drive.companyName || "Company"}</Link><p className="mt-1 text-sm text-gray-600">{drive.jobRole?.title || drive.jobRoleTitle || drive.title}</p><p className="mt-1 text-xs text-gray-500">{(drive.eligibleDepartments || []).map(item => item.code || item.name).join(", ") || "Branch criteria not specified"}</p></div></div></td>
              <td><p className="tabular-nums whitespace-nowrap">{formatDriveDate(drive.driveDate)}</p><p className="mt-1 text-xs text-gray-500">{drive.venue || "Venue to be announced"}</p></td>
              <td className="tabular-nums font-semibold whitespace-nowrap">{formatCTC(drive.packageLPA)}</td>
              <td><DriveStatusBadge status={drive.status} /></td>
              <td className="tabular-nums"><p>{drive.participationsCount ?? "—"} participants</p><p className="mt-1 text-xs text-gray-500">{drive.selectionsCount ?? "—"} selected</p></td>
              <td><div className="flex gap-2"><ConsoleButton onClick={() => { setFeedback(""); setEditingDriveId(drive.id); }} aria-label={`Edit ${drive.title}`}>Edit</ConsoleButton><Link className="console-button console-button-secondary" to={`/drives/${drive.id}`} aria-label={`Manage ${drive.company?.name || drive.companyName || drive.title}`}>Manage</Link></div></td>
            </tr>)}</tbody>
          </table>
        </div>
        <Pagination currentPage={page} totalPages={pagination.totalPages} totalItems={pagination.total} pageSize={PAGE_SIZE} recordLabel="drives" onPageChange={setPage} />
      </>}
    </section>
    {showCreate && <CreateDriveModal isOpen onClose={() => setShowCreate(false)} onDriveCreated={drive => { if (drive?.id) navigate(`/drives/${drive.id}`); else { clearFilters(); refreshAll(); } }} />}
    {editingDriveId !== null && <EditDriveModal driveId={editingDriveId} onClose={() => setEditingDriveId(null)} onSaved={async () => { setFeedback("Drive changes saved."); await refreshAll(); }} />}
    {showSelections && <BulkPrnPasteModal isOpen onClose={() => setShowSelections(false)} drives={selectionDrives} onSaved={refreshAll} />}
  </main>;
}
