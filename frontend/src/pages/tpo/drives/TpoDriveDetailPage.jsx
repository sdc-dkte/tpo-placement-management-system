import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  ClipboardPaste,
  Download,
  Loader2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import {
  getDriveByIdApi,
  getAllEligibleStudentsForDriveApi,
  updateDriveStatusApi,
  bulkCreateSelectionsApi,
  getDriveSelectionsApi,
} from "../../../api/drives";
import {
  ALLOWED_STATUS_TRANSITIONS,
  formatCTC,
  formatDriveDate,
  getDeptLabel,
  getInitials,
} from "../../../utils/drives";
import EmailOutreachCard from "./EmailOutreachCard";
import CandidateRosterTable from "./CandidateRosterTable";
import BulkPrnPasteModal from "./BulkPrnPasteModal";

const mapSelectionRow = (s) => ({
  id: s.selectionId || s.id,
  prn: s.PRN || s.prn,
  name: s.studentName || s.name || s.user?.name,
  department: s.department,
  packageLPA: s.packageLPA,
  status: s.status,
});

const csvCell = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

export default function TpoDriveDetailPage() {
  const { driveId } = useParams();
  const navigate = useNavigate();

  const [drive, setDrive] = useState(null);
  const [eligibleStudents, setEligibleStudents] = useState([]);
  const [placedStudents, setPlacedStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isBulkPrnOpen, setIsBulkPrnOpen] = useState(false);

  const loadRosters = useCallback(async (id) => {
    const [eligibleRes, selectionsRes] = await Promise.all([
      getAllEligibleStudentsForDriveApi(id, { statusFilter: "eligible_only" }),
      getDriveSelectionsApi(id).catch(() => ({ data: [] })),
    ]);
    setEligibleStudents(eligibleRes?.data || []);
    setPlacedStudents((selectionsRes?.data || []).map(mapSelectionRow));
  }, []);

  useEffect(() => {
    if (!driveId) return;
    let active = true;
    setIsLoading(true);
    setError(null);

    Promise.all([
      getDriveByIdApi(driveId),
      getAllEligibleStudentsForDriveApi(driveId, { statusFilter: "eligible_only" }),
      getDriveSelectionsApi(driveId).catch(() => ({ data: [] })),
    ])
      .then(([driveRes, eligibleRes, selectionsRes]) => {
        if (!active) return;
        setDrive(driveRes.data);
        setEligibleStudents(eligibleRes?.data || []);
        setPlacedStudents((selectionsRes?.data || []).map(mapSelectionRow));
      })
      .catch((err) => {
        if (active) setError(err.message || "Failed to load drive details.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [driveId]);

  const handleStatusChange = async (newStatus) => {
    if (!drive || isUpdatingStatus) return;
    if (
      newStatus === "CANCELLED" &&
      !window.confirm("Cancel this recruitment drive? Cancelled drives cannot be reopened.")
    ) {
      return;
    }
    setIsUpdatingStatus(true);
    setFeedback(null);
    try {
      await updateDriveStatusApi(drive.id, newStatus);
      setDrive((prev) => ({ ...prev, status: newStatus }));
      setFeedback({ type: "success", text: `Drive status updated to ${newStatus}.` });
    } catch (err) {
      setFeedback({ type: "error", text: err.message || "Cannot update drive status." });
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleExportAttendance = () => {
    if (eligibleStudents.length === 0) {
      setFeedback({ type: "error", text: "No eligible candidates available to export." });
      return;
    }

    const headers = [
      "PRN",
      "Candidate Name",
      "Department",
      "CGPA",
      "10th %",
      "12th / Diploma %",
      "Active Backlogs",
      "Attendance",
    ];
    const rows = eligibleStudents.map((s) =>
      [
        s.PRN || s.prn,
        s.name || s.user?.name,
        getDeptLabel(s),
        s.CGPA ?? s.cgpa ?? "",
        s.tenthPercentage ?? "",
        s.twelfthPercentage ?? s.diplomaPercentage ?? "",
        s.activeBacklogs ?? 0,
        "",
      ]
        .map(csvCell)
        .join(",")
    );

    const blob = new Blob([[headers.map(csvCell).join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const safeTitle = (drive?.title || "Recruitment_Drive").replace(/[^a-zA-Z0-9]/g, "_");
    link.href = url;
    link.download = `DKTE_${safeTitle}_Attendance_Roster.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleConfirmBulkPlacements = async ({ manualPrns, confirmedPackage }) => {
    const packageLPA = Number(confirmedPackage);

    if (!Number.isFinite(packageLPA) || packageLPA <= 0) {
      throw new Error("Please specify a valid CTC package greater than 0.");
    }
    if (!manualPrns?.length) {
      throw new Error("Please enter or paste at least one candidate PRN.");
    }

    const res = await bulkCreateSelectionsApi({
      driveId: Number(drive.id),
      packageLPA,
      prns: manualPrns,
    });

    await loadRosters(drive.id).catch(() => {});

    const summary = res.data || {};
    const successful = summary.successful || 0;
    const skipped = summary.skipped || 0;
    const failed = summary.failed || 0;

    setFeedback({
      type: failed > 0 ? "error" : "success",
      text: `Selections processed: ${successful} placed, ${skipped} skipped, ${failed} failed.`,
    });

    return summary;
  };

  if (isLoading) {
    return (
      <div className="p-8 text-center text-gray-500 flex flex-col items-center justify-center min-h-[300px]">
        <Loader2 className="w-6 h-6 animate-spin text-[#111827] mb-2" />
        <span className="text-xs font-medium">Loading placement drive operations console...</span>
      </div>
    );
  }

  if (error || !drive) {
    return (
      <div className="p-6">
        <button
          type="button"
          onClick={() => navigate("/drives")}
          className="inline-flex items-center gap-1.5 text-xs text-gray-700 hover:text-[#111827] font-bold mb-4 bg-white px-3 py-1.5 rounded border border-[#E5E7EB] cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Drives</span>
        </button>
        <div className="p-4 bg-red-50 border border-red-200 rounded text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error || "Placement drive not found."}</span>
        </div>
      </div>
    );
  }

  const companyName = drive.company?.name || drive.companyName || "Company";
  const roleTitle = drive.jobRole?.title || drive.jobRoleTitle || drive.title;
  const criteria = drive.eligibility || drive.eligibilityCriteria;
  const gradYears = criteria?.graduationYears?.length
    ? `Batch of ${criteria.graduationYears.join(", ")}`
    : null;
  const deptCodes = criteria?.departments?.map((d) => d.code || d.name).join(", ");
  const criteriaSummary = criteria
    ? [
        `CGPA ≥ ${criteria.minimumCGPA ?? 0}`,
        `${criteria.maximumBacklogs ?? 0} Backlogs`,
        `10th ≥ ${criteria.minimumTenth ?? 0}%`,
        criteria.minimumTwelfth != null ? `12th/Dip ≥ ${criteria.minimumTwelfth}%` : null,
        deptCodes || null,
        criteria.allowPreviousPlacement === false ? "Clause 4.2 Locked" : "Open to Placed",
      ]
        .filter(Boolean)
        .join(" • ")
    : "Open Criteria";
  const transitions = ALLOWED_STATUS_TRANSITIONS[drive.status] || [];

  return (
    <main className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate("/drives")}
          className="inline-flex items-center gap-1.5 text-xs text-gray-700 hover:text-[#111827] font-bold bg-white px-3 py-1.5 rounded border border-[#E5E7EB] shadow-xs cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Recruitment Drives</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportAttendance}
            className="h-8 px-3 border border-[#E5E7EB] rounded bg-white hover:bg-slate-50 text-xs font-semibold text-gray-700 flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-gray-500" />
            <span>Export Attendance CSV</span>
          </button>

          <button
            type="button"
            onClick={() => setIsBulkPrnOpen(true)}
            className="h-8 px-4 bg-[#FECC00] hover:bg-[#E5B800] text-[#111827] font-bold text-xs rounded flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <ClipboardPaste className="w-3.5 h-3.5" />
            <span>Bulk Select Placed Students (PRN Paste)</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded text-xs flex items-center justify-between gap-2 border ${
            feedback.type === "error"
              ? "bg-red-50 border-red-200 text-red-800"
              : "bg-emerald-50 border-emerald-200 text-emerald-900"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "error" ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="bg-white border border-[#E5E7EB] rounded p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded bg-[#111827] text-[#FECC00] flex items-center justify-center font-bold text-base tracking-wider shrink-0 border border-gray-700">
            {getInitials(companyName)}
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-[#111827]">
                {companyName} — {roleTitle}
              </h1>
              {gradYears && (
                <span className="text-xs font-mono text-gray-500 font-medium">({gradYears})</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 font-mono">
              <span className="flex items-center gap-1 font-sans text-gray-600">
                <Calendar className="w-3.5 h-3.5 text-gray-400" />
                {formatDriveDate(drive.driveDate, "Schedule Pending")}
              </span>
              <span>•</span>
              <span className="font-bold text-[#111827] font-mono tabular-nums text-sm">
                {formatCTC(drive.packageLPA)}
              </span>
              <span>•</span>
              <span className="text-gray-600 font-sans">
                {drive.venue || "Venue TBD"}
              </span>
            </div>

            <div className="text-[11px] text-gray-500 mt-0.5">
              Criteria: <span className="font-semibold text-gray-700">{criteriaSummary}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 self-end md:self-center">
          <div className="text-right">
            <span className="text-[10px] text-gray-400 uppercase font-semibold block">
              Eligible Pool
            </span>
            <span className="text-2xl font-bold font-mono text-[#111827] tabular-nums">
              {eligibleStudents.length}
            </span>
          </div>

          <div className="w-px h-8 bg-[#E5E7EB]" />

          <div className="flex flex-col gap-1 items-end">
            <span className="text-[10px] text-gray-400 uppercase font-semibold">Drive Status</span>
            <select
              value={drive.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              disabled={isUpdatingStatus || transitions.length === 0}
              className="text-xs font-bold px-2.5 py-1 rounded border border-[#E5E7EB] bg-white cursor-pointer focus:outline-none disabled:bg-slate-100 disabled:text-gray-500"
            >
              <option value={drive.status}>
                {drive.status} {transitions.length === 0 ? "(Terminal)" : "(Current)"}
              </option>
              {transitions.map((next) => (
                <option key={next} value={next}>
                  Move to {next}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <EmailOutreachCard drive={drive} eligibleCount={eligibleStudents.length} />

      <CandidateRosterTable
        eligibleStudents={eligibleStudents}
        placedStudents={placedStudents}
        cohortLabel={gradYears}
        isLoading={isLoading}
        onOpenBulkPrnModal={() => setIsBulkPrnOpen(true)}
      />

      <BulkPrnPasteModal
        isOpen={isBulkPrnOpen}
        onClose={() => setIsBulkPrnOpen(false)}
        drive={drive}
        eligibleStudents={eligibleStudents}
        onConfirmPlacements={handleConfirmBulkPlacements}
      />
    </main>
  );
}
