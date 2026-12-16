import { useEffect, useRef, useState } from "react";
import { getAllEligibleStudentsForDriveApi, getDriveSelectionsApi } from "../../../api/drives";
import { reviewSelectionRoster } from "../../../utils/selectionReview";
import { getDeptLabel } from "../../../utils/drives";
import { useUnsavedClose } from "../../../hooks/useUnsavedClose";

export default function BulkPrnPasteModal({ isOpen, onClose, drive, eligibleStudents = [], onConfirmPlacements }) {
  const dialogRef = useRef(null);
  const busyRef = useRef(false);
  const { markDirty, resetDirty, requestClose: close } = useUnsavedClose(onClose, busyRef);
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  const [packageLPA, setPackageLPA] = useState(String(drive?.packageLPA || ""));
  const [rows, setRows] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const [result, setResult] = useState(null);
  const prns = [...new Set(input.toUpperCase().split(/[\s,;]+/).filter(Boolean))];
  const duplicates = input.split(/[\s,;]+/).filter(Boolean).length - prns.length;
  const ready = (rows || []).filter(r => r.status === "READY" && r.include);
  const validAmounts = ready.every(r => Number.isFinite(Number(r.packageLPA)) && Number(r.packageLPA) > 0);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const opener = document.activeElement;
    if (!dialog.open) dialog.showModal();
    return () => {
      if (dialog.open) dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, [isOpen]);

  const changeInput = value => {
    setInput(value);
    setRows(null);
    setAcknowledged(false);
    setResult(null);
    if (value.trim()) markDirty();
    else if (packageLPA === String(drive?.packageLPA || "")) resetDirty();
  };
  const goBack = () => {
    if (busyRef.current) return;
    const hasAdjustedCtc = (rows || []).some(r => String(r.packageLPA) !== String(packageLPA));
    if (hasAdjustedCtc && !window.confirm("Going back will discard your adjusted per-student CTCs. Continue?")) return;
    setRows(null);
    setAcknowledged(false);
  };
  const review = async () => {
    if (busyRef.current || !prns.length) return;
    busyRef.current = true;
    setBusy(true); setError(null); setRows(null); setAcknowledged(false); setResult(null);
    try {
      setProgress("Refreshing the drive roster and existing selections…");
      const [roster, selections] = await Promise.all([
        getAllEligibleStudentsForDriveApi(drive.id, { statusFilter: "all" }),
        getDriveSelectionsApi(drive.id),
      ]);
      const checked = reviewSelectionRoster(prns, roster.data || [], selections.data || []);
      setRows(checked.map(row => ({ ...row, include: row.status === "READY", packageLPA })));
    } catch (err) { setError(err.message || "Could not review students. Retry."); }
    finally { busyRef.current = false; setBusy(false); setProgress(""); }
  };
  const confirm = async () => {
    if (busyRef.current || !ready.length || !validAmounts || !acknowledged) return;
    busyRef.current = true; setBusy(true); setError(null);
    try {
      const summary = await onConfirmPlacements({ entries: ready.map(r => ({ prn: r.prn, packageLPA: Number(r.packageLPA) })), onProgress: (done, total) => setProgress(`Processed ${done} of ${total} students…`) });
      setResult(summary);
      // Preserve the full result until dismissed; only unresolved PRNs remain for a new review.
      const remaining = summary.results.filter(r => !["SUCCESS", "SKIPPED"].includes(r.status)).map(r => r.prn);
      setInput(remaining.join("\n")); setRows(null); setAcknowledged(false);
      if (remaining.length === 0) resetDirty();
    } catch (err) { setError(`${err.message} Review students again before retrying.`); setRows(null); }
    finally { busyRef.current = false; setBusy(false); setProgress(""); }
  };
  if (!isOpen) return null;
  const candidates = eligibleStudents.filter(s => `${s.PRN || s.prn} ${s.name || s.user?.name} ${getDeptLabel(s)}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <dialog ref={dialogRef} aria-labelledby="selection-title" onCancel={e => { e.preventDefault(); close(); }} className="console-dialog console-form m-auto p-0 rounded border bg-white w-[850px] max-w-[95vw]">
      <div className="p-5 border-b flex items-start justify-between gap-3">
        <div><h2 id="selection-title" className="font-bold">Record recruiter selections</h2><p className="text-xs text-gray-600 mt-1">For final recruiter outcomes verified by the TPO. This does not record shortlisting or attendance.</p></div>
        <button aria-label="Close" disabled={busy} onClick={close}>✕</button>
      </div>
      <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto text-sm">
        {error && <p role="alert" className="p-3 bg-red-50 text-red-800">{error}</p>}
        {result && <div role="status" className="p-3 bg-slate-100 space-y-2">
          <p>{result.successful} recorded; {result.skipped} skipped (existing selection); {result.failed} blocked; {result.unresolved || 0} unconfirmed/not submitted.</p>
          <ul>{result.results.filter(r => r.status !== "SUCCESS").map(r => <li key={r.prn}><strong>{r.prn}</strong>: {r.message}{r.reasons?.length ? ` ${r.reasons.join(" ")}` : ""}</li>)}</ul>
          <p>Successful records are saved. Review the remaining PRNs before retrying.</p>
        </div>}
        {!rows && <>
          <label className="block">Find eligible students<input aria-label="Find eligible students" value={search} disabled={busy} onChange={e => setSearch(e.target.value)} placeholder="Search name, PRN or department" className="block w-full border rounded p-2 mt-1" /></label>
          <div className="max-h-44 overflow-y-auto border rounded divide-y">
            {candidates.map(s => { const prn = s.PRN || s.prn; return <label key={prn} className="flex gap-2 p-2"><input type="checkbox" disabled={busy} checked={prns.includes(prn.toUpperCase())} onChange={e => changeInput(e.target.checked ? [...prns, prn].join("\n") : prns.filter(p => p !== prn.toUpperCase()).join("\n"))} /><span><strong>{s.name || s.user?.name}</strong> · {prn} · {getDeptLabel(s)}</span></label>; })}
            {!candidates.length && <p className="p-3 text-gray-500">No matching eligible students. Paste a PRN below to check the latest roster.</p>}
          </div>
          <label className="block">Or paste PRNs<textarea aria-label="Candidate PRNs" disabled={busy} rows={3} value={input} onChange={e => changeInput(e.target.value)} placeholder="Separate PRNs with commas, spaces or new lines" className="block w-full border rounded p-2 mt-1 font-mono" /></label>
          <p>{prns.length} unique PRNs{duplicates > 0 ? `; ${duplicates} duplicates removed` : ""}. Lists over 100 are processed in batches.</p>
          <label className="block">Default confirmed CTC (₹ LPA)<input type="number" min="0.01" step="0.01" disabled={busy} value={packageLPA} onChange={e => { markDirty(); setPackageLPA(e.target.value); }} className="block border rounded p-2 mt-1" /></label>
        </>}
        {rows && <>
          <p>{ready.length} selected for recording. This is an advisory review of the latest roster. Backend eligibility is checked when saving.</p>
          <div className="overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr><th>Include</th><th>Student</th><th>Validation</th><th>CTC (₹ LPA)</th></tr></thead><tbody>
            {rows.map((row, index) => <tr key={row.prn} className="border-t"><td className="p-2"><input aria-label={`Include ${row.prn}`} type="checkbox" disabled={busy || row.status !== "READY"} checked={row.include} onChange={e => { markDirty(); setRows(prev => prev.map((r, i) => i === index ? { ...r, include: e.target.checked } : r)); }} /></td><td className="p-2"><strong>{row.name || "Unknown student"}</strong><div className="font-mono">{row.prn}</div><div>{row.department}</div></td><td className="p-2">{row.message}</td><td className="p-2">{row.status === "READY" && <input aria-label={`CTC for ${row.prn}`} type="number" min="0.01" step="0.01" disabled={busy} value={row.packageLPA} onChange={e => { markDirty(); setRows(prev => prev.map((r, i) => i === index ? { ...r, packageLPA: e.target.value } : r)); }} className="border p-2 w-24" />}</td></tr>)}
          </tbody></table></div>
          <label className="flex gap-2 p-3 bg-amber-50 text-amber-950"><input type="checkbox" checked={acknowledged} disabled={busy} onChange={e => setAcknowledged(e.target.checked)} /><span>I verified these final recruiter selections and CTCs. Each student can have one active official selection. Declined offers remain on record; use Correct selection only for erroneous entries. Participation exceptions do not permit a second official selection.</span></label>
        </>}
        {busy && <p role="status">{progress || "Saving…"} Keep this dialog open.</p>}
      </div>
      <div className="p-5 border-t flex justify-between gap-3 text-sm">
        <button disabled={busy} onClick={close} className="console-button console-button-secondary">Close</button>
        <div className="flex gap-3">{rows && <button disabled={busy} onClick={goBack}>Back</button>}
          {rows ? <button disabled={busy || !ready.length || !validAmounts || !acknowledged} onClick={confirm} className="console-button console-button-primary">Record {ready.length} selections</button> : <button disabled={busy || !prns.length || !Number.isFinite(Number(packageLPA)) || Number(packageLPA) <= 0} onClick={review} className="console-button console-button-primary">Review {prns.length} students</button>}
        </div>
      </div>
    </dialog>
  );
}
