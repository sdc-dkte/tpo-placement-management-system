import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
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

  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get("create") !== "1") return;
    setIsCreateModalOpen(true);
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      next.delete("create");
      return next;
    }, { replace: true });
  }, [searchParams, setSearchParams]);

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
