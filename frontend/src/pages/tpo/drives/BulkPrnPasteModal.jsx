import { useEffect, useRef, useState } from "react";
import { bulkCreateSelectionsApi, previewSelectionsApi } from "../../../api/drives";
import { getDeptLabel } from "../../../utils/drives";
import { recordSelectionBatches } from "../../../utils/selectionImport";
import { MAX_PREVIEW_PRNS, parseSelectionPrns, parsePrnUpload, selectionPreviewKey, validateSelectionPreview, readySelectionEntries } from "../../../utils/selectionPreview";
import { useUnsavedClose } from "../../../hooks/useUnsavedClose";
import { ConsoleButton } from "../../../components/console/ConsoleUI";

const OUTCOME_STYLE = {
  READY: "bg-green-100 text-green-800",
  BLOCKED: "bg-red-100 text-red-800",
  SKIPPED: "bg-slate-100 text-slate-700",
};

export default function BulkPrnPasteModal({ isOpen, onClose, drive, drives = [], eligibleStudents = [], onConfirmPlacements, onSaved }) {
  const dialogRef = useRef(null);
  const busyRef = useRef(false);
  const requestState = useRef({ revision: 0 }).current;
  const { markDirty, resetDirty, requestClose: close } = useUnsavedClose(onClose, busyRef);
  const [driveId, setDriveId] = useState(String(drive?.id || ""));
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [packageLPA, setPackageLPA] = useState(String(drive?.packageLPA || ""));
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [result, setResult] = useState(null);
  const options = drives.length ? drives : drive ? [drive] : [];
  const selectedDrive = options.find(item => String(item.id) === driveId);
  const prns = parseSelectionPrns(input);
  const request = { driveId: Number(driveId), packageLPA: Number(packageLPA), prns };
  const key = selectionPreviewKey(request);
  const currentPreview = preview?.key === key ? preview.data : null;
  const valid = selectedDrive && selectedDrive.status !== "CANCELLED" && Number.isFinite(request.packageLPA) && request.packageLPA > 0 && prns.length > 0 && prns.length <= MAX_PREVIEW_PRNS;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const opener = document.activeElement;
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("h2")?.focus({ preventScroll: true });
    return () => {
      requestState.revision++;
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, [isOpen, requestState]);

  const invalidate = () => {
    requestState.revision++;
    setPreview(null); setAcknowledged(false); setResult(null); setError(null); markDirty();
  };
  const changeInput = value => { invalidate(); setInput(value); };
  const upload = async event => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busyRef.current) return;
    invalidate();
    if (!/\.(csv|txt)$/i.test(file.name) || file.size > 256 * 1024) {
      setError("Choose a CSV or TXT file up to 256 KB containing PRNs only (optional PRN header)."); return;
    }
    const version = requestState.revision;
    busyRef.current = true; setBusy(true); setProgress("Reading PRNs…");
    try {
      const uploaded = parsePrnUpload(await file.text());
      if (version === requestState.revision) setInput(uploaded.join("\n"));
    } catch { if (version === requestState.revision) setError("The file could not be read. Choose it again."); }
    finally { busyRef.current = false; setBusy(false); setProgress(""); }
  };
  const review = async () => {
    if (busyRef.current || !valid) return;
    const version = ++requestState.revision;
    busyRef.current = true; setBusy(true); setError(null); setPreview(null); setResult(null); setAcknowledged(false);
    setProgress("Checking selections…");
    try {
      const response = await previewSelectionsApi(request);
      const data = validateSelectionPreview(response.data, request);
      if (version === requestState.revision) setPreview({ key, data });
    } catch (err) {
      if (version === requestState.revision) setError([404, 405].includes(err.status) ? "Selection preview is unavailable on this server. Your selections have not been saved." : err.message || "Could not preview selections. Try again.");
    } finally { busyRef.current = false; setBusy(false); setProgress(""); }
  };
  const confirm = async () => {
    if (busyRef.current || !valid || !currentPreview || !acknowledged) return;
    const entries = readySelectionEntries(currentPreview, request);
    if (!entries.length) return;
    const version = requestState.revision;
    const blockedPrns = currentPreview.results
      .filter(row => row.outcome === "BLOCKED")
      .map(row => row.prn.trim().toUpperCase());
    busyRef.current = true; setBusy(true); setError(null); setProgress("Saving selections…");
    setPreview(null); setAcknowledged(false);
    try {
      const onProgress = (done, total) => {
        if (version === requestState.revision) setProgress(`Processed ${done} of ${total} students…`);
      };
      const summary = onConfirmPlacements
        ? await onConfirmPlacements({ driveId: request.driveId, entries, onProgress })
        : await recordSelectionBatches(entries, batch => bulkCreateSelectionsApi({ driveId: request.driveId, ...batch }), onProgress);
      if (version !== requestState.revision) return;
      setResult(summary);
      const remainingFromBatch = summary.results
        .filter(row => !["SUCCESS", "SKIPPED"].includes(row.status))
        .map(row => row.prn);
      setInput([...remainingFromBatch, ...blockedPrns].join("\n"));
      resetDirty();
      try { await onSaved?.(); }
      catch { if (version === requestState.revision) setError("Results are shown below, but the drive list could not refresh. Refresh it before continuing."); }
    } catch (err) {
      if (version === requestState.revision) setError(`${err.message} Some selections may have been saved. Preview again before retrying.`);
    } finally {
      busyRef.current = false;
      if (version === requestState.revision) { setBusy(false); setProgress(""); }
    }
  };
  if (!isOpen) return null;
  const candidates = String(drive?.id) === driveId ? eligibleStudents.filter(student => `${student.PRN || student.prn} ${student.name || student.user?.name} ${getDeptLabel(student)}`.toLowerCase().includes(search.toLowerCase())) : [];
  return <dialog ref={dialogRef} aria-labelledby="selection-title" onCancel={event => { event.preventDefault(); close(); }} className="console-dialog console-form m-auto p-0 rounded border bg-white w-[900px] max-w-[95vw] max-h-[95vh] open:flex flex-col">
    <div className="p-5 border-b flex items-start justify-between gap-3">
      <div><h2 id="selection-title" tabIndex={-1}>Preview &amp; record selections</h2><p className="text-xs text-gray-600 mt-1">Review eligibility before saving official recruiter outcomes.</p></div>
      <ConsoleButton variant="quiet" aria-label="Close selection preview" disabled={busy} onClick={close}>✕</ConsoleButton>
    </div>
    <div className="p-5 space-y-4 max-h-[65vh] overflow-y-auto text-sm">
      {error && <p role="alert" className="p-3 bg-red-50 text-red-800">{error}</p>}
      {result && <div role="status" className="p-3 bg-slate-100 space-y-2">
        <p>{result.successful} saved; {result.skipped} skipped; {result.failed} failed; {result.unresolved || 0} unconfirmed/not submitted.</p>
        <ul>{result.results.map((row, index) => <li key={`${row.prn}-${index}`}><strong>{row.prn}</strong>: {row.status}{row.message ? ` — ${row.message}` : ""}{row.reasons?.length ? ` ${row.reasons.join(" ")}` : ""}</li>)}</ul>
        <p>Review the remaining PRNs with a fresh preview before retrying.</p>
      </div>}
      <fieldset disabled={busy} className="space-y-4">
        <div className="grid sm:grid-cols-2 gap-3">
          <label>Placement drive<select aria-label="Placement drive" value={driveId} onChange={event => { invalidate(); setDriveId(event.target.value); setSearch(""); const next = options.find(item => String(item.id) === event.target.value); setPackageLPA(String(next?.packageLPA || "")); }} className="block w-full border rounded p-2 mt-1"><option value="">Choose a drive</option>{options.map(item => <option key={item.id} value={item.id} disabled={item.status === "CANCELLED"}>{item.title}{item.status === "CANCELLED" ? " (Cancelled)" : ""}</option>)}</select></label>
          <label>Confirmed package (₹ LPA)<input aria-label="Confirmed package (LPA)" type="number" min="0.01" step="0.01" value={packageLPA} onChange={event => { invalidate(); setPackageLPA(event.target.value); }} className="block w-full border rounded p-2 mt-1" /></label>
        </div>
        {!!eligibleStudents.length && String(drive?.id) === driveId && <>
          <label className="block">Find eligible students<input value={search} onChange={event => setSearch(event.target.value)} className="block w-full border rounded p-2 mt-1" placeholder="Search name, PRN or department" /></label>
          <div className="max-h-40 overflow-y-auto border rounded divide-y">{candidates.map(student => { const prn = (student.PRN || student.prn).toUpperCase(); return <label key={prn} className="flex gap-2 p-2"><input type="checkbox" checked={prns.includes(prn)} onChange={event => changeInput(event.target.checked ? [...prns, prn].join("\n") : prns.filter(value => value !== prn).join("\n"))} /><span>{student.name || student.user?.name} · {prn} · {getDeptLabel(student)}</span></label>; })}</div>
        </>}
        <label className="block">Student PRNs<textarea aria-label="Candidate PRNs" rows={3} value={input} onChange={event => changeInput(event.target.value)} placeholder="Separate PRNs with commas, spaces or new lines" className="block w-full border rounded p-2 mt-1 font-mono" /></label>
        <label className="block">Upload PRNs (CSV or TXT)<input type="file" accept=".csv,.txt" onChange={upload} className="block w-full mt-1" /><span className="text-xs text-gray-500">PRNs only, with an optional PRN header. Upload replaces the list above.</span></label>
      </fieldset>
      <p className="tabular-nums">{prns.length} entries · Maximum {MAX_PREVIEW_PRNS} per preview. Duplicate entries are checked by the service.</p>
      {prns.length > MAX_PREVIEW_PRNS && <p role="alert" className="text-red-800">Split this list into groups of 100 or fewer before previewing.</p>}
      {currentPreview && <>
        <dl aria-label="Selection preview summary" className="console-section grid grid-cols-2 sm:grid-cols-4">{[['Total students', currentPreview.summary.total], ['Ready', currentPreview.summary.ready], ['Blocked', currentPreview.summary.blocked], ['Skipped', currentPreview.summary.skipped]].map(([label, value]) => <div key={label} className="p-3"><dt className="text-xs text-gray-500">{label}</dt><dd className="text-2xl font-semibold tabular-nums">{value}</dd></div>)}</dl>
        <div className="console-table-wrap"><table className="console-table min-w-[640px]"><thead><tr><th>PRN</th><th>Outcome</th><th>Reason</th><th>Message</th></tr></thead><tbody>{currentPreview.results.map((row, index) => <tr key={`${row.prn}-${index}`}><td className="font-mono">{row.prn}</td><td><span className={`rounded px-2 py-1 text-xs font-semibold ${OUTCOME_STYLE[row.outcome]}`}>{row.outcome}</span></td><td className="text-xs break-words">{row.reason}</td><td>{row.message}{!!row.reasons?.length && <ul className="list-disc ml-4 mt-1">{row.reasons.map((reason, i) => <li key={i}>{reason}</li>)}</ul>}</td></tr>)}</tbody></table></div>
        {!currentPreview.summary.ready && <p>No students are ready to save. Review the reasons above and update the inputs before previewing again.</p>}
        {!!currentPreview.summary.ready && <label className="flex gap-2"><input type="checkbox" checked={acknowledged} disabled={busy} onChange={event => setAcknowledged(event.target.checked)} /><span>I verified these final recruiter selections and the package. Only READY students will be saved. Each student may have one active official selection.</span></label>}
      </>}
      {!currentPreview && !result && <p className="text-xs text-gray-500">Preview is read-only. Changing the drive, package or PRN list requires a fresh preview. Eligibility is checked again when saving.</p>}
      {busy && <p role="status">{progress}</p>}
    </div>
    <div className="p-5 border-t flex flex-wrap justify-between gap-3">
      <ConsoleButton disabled={busy} onClick={close}>Close</ConsoleButton>
      <div className="flex flex-wrap gap-2"><ConsoleButton disabled={busy || !valid} onClick={review}>Preview Selections</ConsoleButton><ConsoleButton variant="primary" disabled={busy || !valid || !currentPreview?.summary.ready || !acknowledged} onClick={confirm}>Confirm &amp; Save Selections</ConsoleButton></div>
    </div>
  </dialog>;
}
