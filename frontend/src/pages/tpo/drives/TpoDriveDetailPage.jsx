import React, { useState, useEffect, useRef, useLayoutEffect } from "react";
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
  updateSelectionStatusApi,
} from "../../../api/drives";
import {
  ALLOWED_STATUS_TRANSITIONS,
  DRIVE_STATUS_META,
  formatCTC,
  formatDriveDate,
  getDeptLabel,
  getInitials,
} from "../../../utils/drives";
import EmailOutreachCard from "./EmailOutreachCard";
import CandidateRosterTable from "./CandidateRosterTable";
import BulkPrnPasteModal from "./BulkPrnPasteModal";
import EditDriveModal from "./EditDriveModal";
import { ConsolePageHeader, ConsoleButton } from "../../../components/console/ConsoleUI";
import ResolveEligibilityModal from "./ResolveEligibilityModal";
import EligibilityExceptionModal from "./EligibilityExceptionModal";
import SelectionCorrectionModal from "./SelectionCorrectionModal";
import { recordSelectionBatches } from "../../../utils/selectionImport";

const mapSelectionRow = (s) => ({
  id: s.selectionId || s.id,
  prn: s.PRN || s.prn,
  name: s.studentName || s.name || s.user?.name,
  department: s.department,
  packageLPA: s.packageLPA,
  status: s.status,
});

const csvCell = (val) => {
  const raw = String(val ?? "");
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
};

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
  const [editingDrive, setEditingDrive] = useState(false);
  const [eligibilityTarget, setEligibilityTarget] = useState(null);
  const [exceptionTarget, setExceptionTarget] = useState(null);
  const [correctionTarget, setCorrectionTarget] = useState(null);
  const [rosterError, setRosterError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [rosterRevision, setRosterRevision] = useState(0);
  const [updatingSelection, setUpdatingSelection] = useState(null);
  const [isOutreachOpen, setIsOutreachOpen] = useState(false);
  const [retry, setRetry] = useState(0);

  const activeDriveId = useRef(driveId);
  const driveGeneration = useRef(0);
  const refreshSequence = useRef(0);
  const updatingSelectionRef = useRef(false);
  useLayoutEffect(() => {
    activeDriveId.current = driveId;
    driveGeneration.current += 1;
    return () => { driveGeneration.current += 1; };
  }, [driveId]);

  useEffect(() => {
    if (!driveId) return;
    let active = true;
    setIsLoading(true);
    setError(null);
    setRefreshing(false);
    setRosterError(null);
    setIsUpdatingStatus(false);
    setEligibilityTarget(null); setExceptionTarget(null); setCorrectionTarget(null);
    setIsBulkPrnOpen(false); setEditingDrive(false); setFeedback(null);
    setIsOutreachOpen(false);

    Promise.all([
      getDriveByIdApi(driveId),
      getAllEligibleStudentsForDriveApi(driveId, { statusFilter: "all" }),
      getDriveSelectionsApi(driveId),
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
  }, [driveId, retry]);

  const refreshRosters = async () => {
    if (!drive?.id || String(drive.id) !== String(activeDriveId.current)) return null;
    const generation = driveGeneration.current;
    const sequence = ++refreshSequence.current;
    const isCurrent = () => generation === driveGeneration.current && sequence === refreshSequence.current;
    setRosterRevision(value => value + 1);
    setRefreshing(true); setRosterError(null);
    try {
      const [eligibleRes, selectionsRes] = await Promise.all([
        getAllEligibleStudentsForDriveApi(drive.id, { statusFilter: "all" }),
        getDriveSelectionsApi(drive.id),
      ]);
      if (!isCurrent()) return null;
      const nextEligible = eligibleRes?.data || [];
      setEligibleStudents(nextEligible);
      setPlacedStudents((selectionsRes?.data || []).map(mapSelectionRow));
      return nextEligible;
    } catch (err) {
      if (isCurrent()) setRosterError(`Roster could not be refreshed: ${err.message}. Previously loaded rows may be out of date.`);
      return null;
    } finally {
      if (isCurrent()) setRefreshing(false);
    }
  };

  const handleOfferStatus = async (student, status) => {
    if (updatingSelectionRef.current || !drive?.id) return;
    if (!window.confirm(`Record ${status.replaceAll("_", " ").toLowerCase()} for ${student.name}? The official selection stays on record. Use Correct selection only to fix an erroneous entry.`)) return;
    const generation = driveGeneration.current;
    const isCurrent = () => generation === driveGeneration.current;
    updatingSelectionRef.current = true;
    setUpdatingSelection(student.id);
    try {
      await updateSelectionStatusApi(student.id, status);
      if (!isCurrent()) return;
      setPlacedStudents(prev => prev.map(s => s.id === student.id ? { ...s, status } : s));
      setFeedback({ type: "success", text: "Offer status saved." });
      await refreshRosters();
    } catch (err) {
      if (isCurrent()) setFeedback({ type: "error", text: err.message });
    } finally {
      updatingSelectionRef.current = false;
      if (isCurrent()) setUpdatingSelection(null);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!drive || isUpdatingStatus || String(drive.id) !== String(activeDriveId.current)) return;
    if (
      newStatus === "CANCELLED" &&
      !window.confirm("Cancel this recruitment drive? Cancelled drives cannot be reopened.")
    ) {
      return;
    }
    if (
      newStatus === "COMPLETED" &&
      !window.confirm("Mark this recruitment drive as completed? Completed drives cannot be reopened.")
    ) {
      return;
    }
    const requestedDriveId = drive.id;
    const generation = driveGeneration.current;
    const isCurrent = () => generation === driveGeneration.current;
    setIsUpdatingStatus(true);
    setFeedback(null);
    try {
      await updateDriveStatusApi(requestedDriveId, newStatus);
      if (!isCurrent()) return;
      setDrive((prev) => isCurrent() && String(prev?.id) === String(requestedDriveId) ? { ...prev, status: newStatus } : prev);
      setFeedback({ type: "success", text: `Drive status updated to ${newStatus}.` });
    } catch (err) {
      if (isCurrent()) setFeedback({ type: "error", text: err.message || "Cannot update drive status." });
    } finally {
      if (isCurrent()) setIsUpdatingStatus(false);
    }
  };

  const handleExportAttendance = () => {
    if (eligibleStudents.filter(s => s.isEligible).length === 0) {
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
    const rows = eligibleStudents.filter(s => s.isEligible).map((s) =>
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

  const handleConfirmBulkPlacements = async ({ entries, onProgress }) => {
    const generation = driveGeneration.current;
    const summary = await recordSelectionBatches(entries, batch => bulkCreateSelectionsApi({ driveId: drive.id, ...batch }), onProgress);
    if (generation !== driveGeneration.current) return summary;
    await refreshRosters();
    if (generation === driveGeneration.current) {
      setFeedback({ type: summary.failed || summary.unresolved ? "error" : "success", text: `Selections: ${summary.successful} recorded, ${summary.skipped} skipped, ${summary.failed} blocked, ${summary.unresolved} unconfirmed/not submitted.` });
    }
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
        <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{error || "Placement drive not found."}</span><button type="button" onClick={() => setRetry(n => n + 1)} className="underline">Retry</button>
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
        criteria.minimumTwelfth != null ? `12th ≥ ${criteria.minimumTwelfth}%` : null,
        criteria.minimumDiplomaPercentage != null ? `Diploma ≥ ${criteria.minimumDiplomaPercentage}%` : null,
        deptCodes || null,
        criteria.allowPreviousPlacement === false ? "Clause 4.2 Locked" : "Open to Placed",
      ]
        .filter(Boolean)
        .join(" • ")
    : "Open Criteria";
  const transitions = ALLOWED_STATUS_TRANSITIONS[drive.status] || [];

  return (
    <main className="console-page">
      <ConsolePageHeader title={drive.title || `${companyName} — ${roleTitle}`} breadcrumbs={[{ label: "Placement drives", to: "/drives" }, { label: "Drive details" }]} description="Manage eligibility, recruiter selections and student outreach for this drive." actions={<>
        <ConsoleButton onClick={() => setEditingDrive(true)}>Edit drive / criteria</ConsoleButton>
        <ConsoleButton onClick={handleExportAttendance}><Download className="h-4 w-4" />Export roster</ConsoleButton>
        <ConsoleButton variant="primary" onClick={() => setIsBulkPrnOpen(true)} disabled={drive.status === "CANCELLED" || refreshing}><ClipboardPaste className="h-4 w-4" />Record selections</ConsoleButton>
      </>} />

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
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

      <div className="console-section p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded bg-[#111827] text-[#FECC00] flex items-center justify-center font-bold text-base tracking-wider shrink-0 border border-gray-700">
            {getInitials(companyName)}
          </div>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-[#111827]">
                {companyName} — {roleTitle}
              </h2>
              {gradYears && (
                <span className="text-xs font-mono text-gray-500 font-medium">({gradYears})</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 font-mono">
              <span className="flex items-center gap-1 font-sans text-gray-600">
                <Calendar className="w-3.5 h-3.5 text-gray-500" />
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
            <span className="text-[10px] text-gray-500 uppercase font-semibold block">
              Eligible Pool
            </span>
            <span className="text-2xl font-bold font-mono text-[#111827] tabular-nums">
              {eligibleStudents.filter(s => s.isEligible).length}
            </span>
          </div>

          <div className="w-px h-8 bg-[#E5E7EB]" />

          <div className="flex flex-col gap-1 items-end">
            <span className="text-[10px] text-gray-500 uppercase font-semibold">Drive Status</span>
            <select
              aria-label="Drive status"
              value={drive.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              disabled={isUpdatingStatus || transitions.length === 0}
              className="console-select disabled:bg-slate-100 disabled:text-gray-500"
            >
              <option value={drive.status}>
                {DRIVE_STATUS_META[drive.status]?.label || drive.status} {transitions.length === 0 ? "(Terminal)" : "(Current)"}
              </option>
              {transitions.map((next) => (
                <option key={next} value={next}>
                  Move to {DRIVE_STATUS_META[next]?.label || next}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {rosterError && <div role="alert" className="p-3 bg-red-50 text-red-800 text-sm">{rosterError} <button type="button" disabled={refreshing} onClick={refreshRosters} className="underline">Retry roster</button></div>}
      <CandidateRosterTable
        eligibleStudents={eligibleStudents}
        placedStudents={placedStudents}
        cohortLabel={gradYears}
        isLoading={refreshing}
        onOfferStatus={handleOfferStatus}
        updatingSelection={updatingSelection}
        onResolveEligibility={setEligibilityTarget}
        onException={setExceptionTarget}
        onCorrectSelection={setCorrectionTarget}
        onRefresh={refreshRosters}
        canRecord={drive.status !== "CANCELLED" && !refreshing}
        onOpenBulkPrnModal={() => setIsBulkPrnOpen(true)}
      />

      <details className="console-section p-4" open={isOutreachOpen} onToggle={(e) => setIsOutreachOpen(e.currentTarget.open)}><summary className="cursor-pointer text-sm font-semibold">Email students via Gmail</summary>{isOutreachOpen && <div className="mt-4"><EmailOutreachCard embedded drive={drive} rosterRevision={rosterRevision} eligibleCount={eligibleStudents.filter(s => s.isEligible).length} /></div>}</details>
      {exceptionTarget && <EligibilityExceptionModal drive={drive} student={exceptionTarget} onClose={() => setExceptionTarget(null)} onSaved={async text => { await refreshRosters(); setFeedback({ type: "success", text }); }} />}
      {correctionTarget && <SelectionCorrectionModal selection={correctionTarget} onClose={() => setCorrectionTarget(null)} onSaved={async text => { await refreshRosters(); setFeedback({ type: "success", text }); }} />}
      {eligibilityTarget && <ResolveEligibilityModal student={eligibilityTarget} onClose={() => setEligibilityTarget(null)} onEditCriteria={() => { setEligibilityTarget(null); setEditingDrive(true); }} onReviewSelection={id => { setEligibilityTarget(null); navigate(`/drives/${id}`); }} onSaved={async student => {
        const nextEligible = await refreshRosters();
        const updated = nextEligible?.find(row => row.studentId === student.id);
        setFeedback({ type: updated?.isEligible ? "success" : "error", text: updated?.isEligible ? `${student.name} is now eligible for this drive.` : `Student details saved. ${updated?.reasons?.join(" ") || "Eligibility could not be confirmed; refresh the roster."}` });
      }} />}

      {editingDrive && <EditDriveModal driveId={drive.id} onClose={() => setEditingDrive(false)} onSaved={async () => { const res = await getDriveByIdApi(drive.id); setDrive(res.data); await refreshRosters(); setFeedback({ type: "success", text: "Drive changes saved." }); }} />}
      {isBulkPrnOpen && <BulkPrnPasteModal
        isOpen={isBulkPrnOpen}
        onClose={() => setIsBulkPrnOpen(false)}
        drive={drive}
        eligibleStudents={eligibleStudents.filter(s => s.isEligible)}
        onConfirmPlacements={handleConfirmBulkPlacements}
      />}
    </main>
  );
}
