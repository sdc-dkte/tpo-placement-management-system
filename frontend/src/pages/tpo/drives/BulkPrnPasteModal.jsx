import React, { useState, useEffect, useRef, useMemo } from "react";
import { X, ClipboardPaste, CheckCircle2, AlertTriangle, Lock, Loader2, AlertCircle } from "lucide-react";
import { getDeptLabel } from "../../../utils/drives";

export default function BulkPrnPasteModal({
  isOpen,
  onClose,
  drive,
  eligibleStudents = [],
  onConfirmPlacements,
}) {
  const dialogRef = useRef(null);

  const [rawPrnInput, setRawPrnInput] = useState("");
  const [confirmedPackage, setConfirmedPackage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submitResult, setSubmitResult] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) dialog.showModal();
      setConfirmedPackage(drive?.packageLPA ? Number(drive.packageLPA).toFixed(2) : "");
      setSubmitError(null);
      setSubmitResult(null);
    } else {
      if (dialog.open) dialog.close();
      setRawPrnInput("");
      setSubmitError(null);
      setSubmitResult(null);
    }
  }, [isOpen, drive]);

  const parsedPrns = useMemo(() => {
    const tokens = rawPrnInput
      .split(/[\s,;\n\t]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    return Array.from(new Set(tokens));
  }, [rawPrnInput]);

  const { verifiedStudents, unrecognizedPrns } = useMemo(() => {
    const byPrn = new Map(
      eligibleStudents.map((s) => [(s.PRN || s.prn || "").toUpperCase(), s])
    );
    const matched = [];
    const missing = [];
    for (const prn of parsedPrns) {
      const student = byPrn.get(prn);
      if (student) matched.push(student);
      else missing.push(prn);
    }
    return { verifiedStudents: matched, unrecognizedPrns: missing };
  }, [parsedPrns, eligibleStudents]);

  const handleConfirm = async () => {
    if (parsedPrns.length === 0) return;
    setSubmitError(null);
    setSubmitResult(null);
    setIsSubmitting(true);

    try {
      const summary = await onConfirmPlacements?.({
        manualPrns: parsedPrns,
        confirmedPackage,
      });
      if (summary && (summary.failed > 0 || summary.skipped > 0)) {
        setSubmitResult(summary);
      } else {
        setRawPrnInput("");
        onClose();
      }
    } catch (err) {
      setSubmitError(err.message || "Failed to confirm placements.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const failedRows = submitResult?.results?.filter((r) => r.status !== "SUCCESS") || [];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="bulk-prn-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      className="p-0 rounded border border-[#CBD5E1] shadow-2xl w-[720px] max-w-[95vw] bg-white text-[#111827] m-auto"
    >
      <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between bg-white rounded-t">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-[#111827] text-[#FECC00] flex items-center justify-center shadow-xs">
            <ClipboardPaste className="w-4 h-4" />
          </div>
          <div>
            <h2 id="bulk-prn-title" className="font-bold text-sm text-[#111827]">
              Record Placed Candidates (Bulk PRN Paste)
            </h2>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Paste selected PRNs from the recruiter email; backend verifies eligibility &amp; Clause 4.2 rules
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-7 h-7 flex items-center justify-center text-gray-400 hover:text-[#111827] rounded hover:bg-slate-100 cursor-pointer"
          title="Close dialog"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto text-xs bg-slate-50/40">
        {submitError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded text-red-800 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span>{submitError}</span>
          </div>
        )}

        {submitResult && (
          <div className="p-3 bg-amber-50 border border-amber-300 rounded text-amber-950 space-y-1.5">
            <div className="font-bold">
              Processed: {submitResult.successful || 0} placed, {submitResult.skipped || 0} skipped,{" "}
              {submitResult.failed || 0} failed
            </div>
            {failedRows.length > 0 && (
              <ul className="list-disc pl-4 space-y-0.5 text-[11px] font-mono">
                {failedRows.map((r, i) => (
                  <li key={`${r.prn}-${i}`}>
                    {r.prn} ({r.status}): {r.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div>
          <label className="block text-gray-800 font-bold mb-1">
            Selected Candidate PRNs (comma, space, or newline separated) *
          </label>
          <textarea
            rows={3}
            value={rawPrnInput}
            onChange={(e) => setRawPrnInput(e.target.value)}
            placeholder="e.g. 22CS001, 22CS014, 21BCE042"
            className="w-full text-xs font-mono p-3 bg-white border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none leading-relaxed"
          />
        </div>

        <div>
          <label className="block text-gray-700 font-semibold mb-1">Confirmed CTC (₹ LPA) *</label>
          <div className="relative w-full md:w-64">
            <span className="absolute left-3 top-2 text-gray-500 font-mono font-bold">₹</span>
            <input
              type="number"
              step="0.01"
              min="0"
              value={confirmedPackage}
              onChange={(e) => setConfirmedPackage(e.target.value)}
              required
              className="w-full text-xs font-mono font-bold pl-7 pr-12 py-2 bg-white border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none tabular-nums"
            />
            <span className="absolute right-3 top-2 text-gray-400 font-mono text-[11px]">LPA</span>
          </div>
        </div>

        {parsedPrns.length > 0 && (
          <div className="bg-emerald-50 border border-emerald-300 rounded p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-emerald-200 pb-2">
              <span className="font-bold text-emerald-950 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                <span>
                  {verifiedStudents.length} of {parsedPrns.length} PRNs matched in eligible pool
                </span>
              </span>
            </div>

            {verifiedStudents.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                {verifiedStudents.map((student) => {
                  const prn = student.PRN || student.prn;
                  const name = student.name || student.user?.name || "Candidate";
                  const dept = getDeptLabel(student);
                  const cgpa = student.CGPA ?? student.cgpa;

                  return (
                    <div key={prn} className="p-2 bg-white rounded border border-emerald-200 shadow-xs">
                      <span className="font-mono font-bold text-[#111827] block">{prn}</span>
                      <span className="text-gray-700 truncate block">
                        {name} {dept !== "—" ? `• ${dept}` : ""} {cgpa != null ? `(${cgpa})` : ""}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {unrecognizedPrns.length > 0 && (
              <div className="p-2 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-900 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Not in eligible pool ({unrecognizedPrns.length}): </span>
                  <span className="font-mono">{unrecognizedPrns.join(", ")}</span>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="p-3 bg-amber-50 border border-amber-300 rounded text-amber-950 text-xs flex items-start gap-2">
          <Lock className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" />
          <span>
            <strong>DKTE Clause 4.2 Lockdown:</strong> Backend validates eligibility, duplicate PRNs, and previous placement locks atomically upon submission.
          </span>
        </div>
      </div>

      <div className="px-6 py-4 bg-white border-t border-[#E5E7EB] flex items-center justify-between rounded-b">
        <button
          type="button"
          onClick={onClose}
          disabled={isSubmitting}
          className="px-4 py-2 border border-[#E5E7EB] rounded text-xs font-semibold text-gray-600 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
        >
          {submitResult ? "Close" : "Cancel"}
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          disabled={isSubmitting || parsedPrns.length === 0}
          className="px-5 py-2.5 bg-[#FECC00] hover:bg-[#E5B800] text-[#111827] font-bold text-xs rounded flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
        >
          {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
          <span>
            {isSubmitting
              ? "Recording Selections..."
              : `Confirm Placements (${parsedPrns.length})`}
          </span>
        </button>
      </div>
    </dialog>
  );
}
