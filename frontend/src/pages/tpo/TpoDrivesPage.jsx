import React, { useState, useEffect, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  ChevronRight,
  Loader2,
  AlertCircle,
  Zap,
  Calendar,
  Award,
} from "lucide-react";
import { getDrivesApi } from "../../api/drives";
import { getDashboardOverviewApi } from "../../api/students";
import {
  DRIVE_STATUS_META,
  formatCTC,
  formatDriveDate,
  getInitials,
} from "../../utils/drives";
import CreateDriveModal from "./drives/CreateDriveModal";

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
    placedStudents: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const [activeTab, setActiveTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [ctcRange, setCtcRange] = useState("all");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const loadDrives = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const [drivesRes, overviewRes] = await Promise.all([
        getDrivesApi({ limit: 100, sortBy: "createdAt", sortOrder: "desc" }),
        getDashboardOverviewApi().catch(() => null),
      ]);

      const drivesList = drivesRes.data || [];
      setDrives(drivesList);

      const ongoingCount = drivesList.filter((d) => d.status === "ONGOING").length;
      const upcomingCount = drivesList.filter((d) => d.status === "UPCOMING").length;
      const totalSelections = drivesList.reduce(
        (sum, d) => sum + (d.selectionsCount || 0),
        0
      );

      setOverviewStats({
        activeDrives: overviewRes?.data?.ongoingDrives ?? ongoingCount,
        upcomingDrives: overviewRes?.data?.upcomingDrives ?? upcomingCount,
        placedStudents: overviewRes?.data?.placedStudents ?? totalSelections,
      });
    } catch (err) {
      setError(err.message || "Failed to load placement drives.");
    } finally {
      setIsLoading(false);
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

  const upcomingCompanies = useMemo(
    () =>
      drives
        .filter((d) => d.status === "UPCOMING")
        .map((d) => d.companyName || d.company?.name)
        .filter(Boolean)
        .slice(0, 3),
    [drives]
  );

  const kpiCards = [
    {
      label: "Active Drives Now",
      value: overviewStats.activeDrives,
      sub: "Currently conducting campus drives",
      icon: <Zap className="w-4 h-4" />,
      iconBox: "bg-[#FECC00]/20 text-[#B45309]",
      valueClass: "text-[#111827]",
    },
    {
      label: "Upcoming Campus Visits",
      value: `${overviewStats.upcomingDrives} ${overviewStats.upcomingDrives === 1 ? "Company" : "Companies"}`,
      sub: upcomingCompanies.length > 0 ? upcomingCompanies.join(", ") : "No upcoming visits scheduled",
      icon: <Calendar className="w-4 h-4" />,
      iconBox: "bg-blue-50 text-blue-600",
      valueClass: "text-[#111827]",
    },
    {
      label: "Placements Confirmed",
      value: `${overviewStats.placedStudents} Placed`,
      sub: "Official selections with Clause 4.2 lock",
      icon: <Award className="w-4 h-4" />,
      iconBox: "bg-emerald-50 text-emerald-600",
      valueClass: "text-emerald-700",
    },
  ];

  return (
    <main className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#111827] tracking-tight">
            Recruitment Drives
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Manage campus recruitment drives, eligibility pools, and official student selections.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsCreateModalOpen(true)}
          className="h-9 px-4 bg-[#FECC00] hover:bg-[#E5B800] text-[#111827] font-bold text-xs rounded flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Post New Drive</span>
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {kpiCards.map(({ label, value, sub, icon, iconBox, valueClass }) => (
          <div key={label} className="bg-white border border-[#E5E7EB] rounded p-4 flex flex-col justify-between shadow-xs">
            <div className="flex items-center justify-between text-xs text-gray-500 font-semibold uppercase tracking-wider">
              <span>{label}</span>
              <div className={`w-8 h-8 rounded flex items-center justify-center ${iconBox}`}>
                {icon}
              </div>
            </div>
            <div className={`my-2 text-2xl font-bold font-mono tabular-nums ${valueClass}`}>
              {value}
            </div>
            <div className="text-[11px] text-gray-500 truncate">{sub}</div>
          </div>
        ))}
      </section>

      <section className="bg-white border border-[#E5E7EB] rounded shadow-xs p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-6 border-b border-[#E5E7EB] text-xs">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`pb-3 font-semibold transition-colors cursor-pointer ${
                activeTab === tab.key
                  ? "border-b-2 border-[#FECC00] text-[#111827] font-bold"
                  : "text-gray-500 hover:text-[#111827]"
              }`}
            >
              {tab.label} ({statusCounts[tab.key]})
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <div className="relative w-64">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-gray-400" />
              <input
                type="text"
                placeholder="Search company or role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-[#E5E7EB] rounded text-xs text-gray-700 focus:outline-none focus:border-[#111827]"
              />
            </div>

            <select
              value={ctcRange}
              onChange={(e) => setCtcRange(e.target.value)}
              className="h-8 px-2.5 bg-slate-50 border border-[#E5E7EB] rounded text-xs text-gray-700 focus:outline-none focus:border-[#111827]"
            >
              <option value="all">CTC: All Packages</option>
              <option value="high">&gt; ₹10.00 LPA</option>
              <option value="mid">₹6.00 – ₹10.00 LPA</option>
              <option value="low">&lt; ₹6.00 LPA</option>
            </select>
          </div>

          <span className="text-xs text-gray-500 font-mono">
            Showing {filteredDrives.length} of {drives.length} drives
          </span>
        </div>

        <div className="overflow-x-auto border border-[#E5E7EB] rounded">
          <table className="w-full text-left border-collapse text-xs">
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
                        <button
                          type="button"
                          onClick={() => setIsCreateModalOpen(true)}
                          className="text-xs font-bold text-[#111827] bg-[#FECC00] hover:bg-[#E5B800] px-3.5 py-1.5 rounded cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Post New Drive</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTab("all");
                            setSearchQuery("");
                            setCtcRange("all");
                          }}
                          className="text-xs font-semibold text-[#111827] bg-slate-100 hover:bg-slate-200 px-3.5 py-1.5 rounded cursor-pointer"
                        >
                          Clear Filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                filteredDrives.map((drive) => {
                  const companyName = drive.companyName || drive.company?.name || "Company";
                  const roleTitle = drive.jobRoleTitle || drive.jobRole?.title || drive.title;
                  const statusMeta = DRIVE_STATUS_META[drive.status] || DRIVE_STATUS_META.UPCOMING;
                  const isActive = drive.status === "UPCOMING" || drive.status === "ONGOING";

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
                        {drive.selectionsCount ?? 0}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border ${statusMeta.badgeClass}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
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
                          className={`h-7 px-3 font-bold rounded text-xs transition-colors cursor-pointer shadow-xs inline-flex items-center gap-1 ${
                            isActive
                              ? "bg-[#FECC00] hover:bg-[#E5B800] text-[#111827]"
                              : "bg-slate-100 hover:bg-slate-200 text-[#111827]"
                          }`}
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

      <CreateDriveModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onDriveCreated={(newDrive) => {
          if (newDrive?.id) {
            navigate(`/drives/${newDrive.id}`);
          } else {
            loadDrives();
          }
        }}
      />
    </main>
  );
}
