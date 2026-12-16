import { useEffect, useRef, useState } from "react";
import { correctSelectionApi, getSelectionApi } from "../../../api/drives";
import { CORRECTION_REASONS, buildCorrectionPayload, requireCorrectionContract } from "../../../utils/placementActions";
import { formatCTC } from "../../../utils/drives";
import { useUnsavedClose } from "../../../hooks/useUnsavedClose";

export default function SelectionCorrectionModal({ selection, onClose, onSaved }) {
  const dialogRef = useRef(null);
  const busyRef = useRef(false);
  const [record, setRecord] = useState(null);
  const [fields, setFields] = useState({ action: "UPDATE", status: "", packageLPA: "", reasonCode: "", reasonDetails: "" });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [needsReload, setNeedsReload] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [retry, setRetry] = useState(0);
  const { markDirty, resetDirty, requestClose } = useUnsavedClose(onClose, busyRef);
  useEffect(() => {
    dialogRef.current?.showModal();
    dialogRef.current?.querySelector("h2")?.focus({ preventScroll: true });
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
    let active = true;
    setRecord(null); setError(null); setConfirmed(false); resetDirty();
    getSelectionApi(selection.id).then(res => {
      if (!active) return;
      setRecord(requireCorrectionContract(res.data)); setNeedsReload(false);
      setFields({ action: "UPDATE", status: res.data.status, packageLPA: String(res.data.packageLPA), reasonCode: "", reasonDetails: "" });
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [selection.id, retry, resetDirty]);
  const change = event => { markDirty(); setConfirmed(false); setFields(previous => ({ ...previous, [event.target.name]: event.target.value })); };
  const submit = async event => {
    event.preventDefault();
    if (busyRef.current || !record || needsReload || !confirmed) return;
    let payload;
    try { payload = buildCorrectionPayload(record, fields); }
    catch (err) { setError(err.message); return; }
    busyRef.current = true; setBusy(true); setError(null);
    try { await correctSelectionApi(record.selectionId, payload); }
    catch (err) {
      setError(`${err.message} Reload the selection before trying again.`);
      setNeedsReload(true); setConfirmed(false); busyRef.current = false; setBusy(false); return;
    }
    resetDirty();
    try { await onSaved(fields.action === "VOID" ? "Erroneous selection voided." : "Selection correction saved."); onClose(); }
    catch { setError("The correction was saved, but the roster could not be refreshed. Close and refresh the roster."); setNeedsReload(true); }
    finally { busyRef.current = false; setBusy(false); }
  };
  return <dialog ref={dialogRef} aria-labelledby="correction-title" onCancel={event => { event.preventDefault(); requestClose(); }} className="console-dialog console-form m-auto bg-white border rounded p-6 w-[640px] max-w-[95vw] max-h-[90vh] overflow-y-auto">
    <h2 id="correction-title" tabIndex={-1} className="font-bold">Correct official selection</h2>
    {error && <p role="alert" className="p-3 mt-3 bg-red-50 text-red-800 text-sm">{error}</p>}
    {!record && !error && <p className="mt-3" role="status">Loading current selection…</p>}
    {record && <>
      <p className="text-sm mt-2">{record.studentName} · {record.PRN} · {record.drive?.title}</p>
      <p className="text-xs mt-2">Current record: {formatCTC(record.packageLPA)} · {record.status.replaceAll("_", " ")} · version {record.version}</p>
      {record.isVoided ? <p className="p-3 mt-3 bg-amber-50">This record has already been voided. Close and refresh the roster.</p> : <form onSubmit={submit} className="mt-4 text-sm space-y-4">
        <fieldset disabled={busy || needsReload} className="space-y-3">
          <label className="block">Action<select name="action" value={fields.action} onChange={change} className="block border rounded p-2 mt-1 w-full"><option value="UPDATE">Correct CTC or offer status</option><option value="VOID">Void an erroneous selection</option></select></label>
          {fields.action === "UPDATE" ? <div className="grid sm:grid-cols-2 gap-3"><label>Confirmed CTC (₹ LPA)<input name="packageLPA" type="number" required min="0.01" step="0.01" value={fields.packageLPA} onChange={change} className="block border rounded p-2 mt-1 w-full" /></label><label>Correct offer status<select name="status" value={fields.status} onChange={change} className="block border rounded p-2 mt-1 w-full"><option value="SELECTED">Selected</option><option value="OFFER_ACCEPTED">Offer accepted</option><option value="OFFER_DECLINED">Offer declined</option></select></label></div> : <p className="p-3 bg-amber-50 text-amber-950">Void only a selection entered in error. The original record and correction history are retained. The backend recalculates placement restrictions and reports. A genuine offer decline should use the offer status instead.</p>}
          <label className="block">Correction reason<select name="reasonCode" required value={fields.reasonCode} onChange={change} className="block border rounded p-2 mt-1 w-full"><option value="">Choose a reason</option>{CORRECTION_REASONS.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
          {fields.reasonCode === "OTHER" && <label className="block">Reason details<textarea name="reasonDetails" required value={fields.reasonDetails} onChange={change} className="block border rounded p-2 mt-1 w-full" /></label>}
          <label className="flex gap-2 text-xs"><input type="checkbox" required checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />I verified this {fields.action === "VOID" ? "erroneous record and its removal from active selections" : "corrected CTC and offer status"}.</label>
          <button disabled={!confirmed} className={`console-button console-button-${fields.action === "VOID" ? "danger" : "primary"}`}>{busy ? "Saving…" : fields.action === "VOID" ? "Void erroneous selection" : "Save correction"}</button>
        </fieldset>
      </form>}
      {!!record.correctionHistory?.length && <details className="text-xs mt-4"><summary className="cursor-pointer">Correction history ({record.correctionHistory.length})</summary><ul className="space-y-2 mt-2">{record.correctionHistory.map(item => <li key={item.id} className="border-t pt-2">{item.action} · {CORRECTION_REASONS.find(([code]) => code === item.reasonCode)?.[1] || item.reasonCode}{item.reasonDetails ? ` · ${item.reasonDetails}` : ""}<div>{item.performedBy?.name} · {new Date(item.createdAt).toLocaleString()}</div><div>{formatCTC(item.previousPackageLPA)} / {item.previousStatus?.replaceAll("_", " ")} → {item.action === "VOID" ? "Voided" : `${formatCTC(item.newPackageLPA)} / ${item.newStatus?.replaceAll("_", " ")}`}</div></li>)}</ul></details>}
    </>}
    <div className="flex justify-between gap-3 mt-4"><button disabled={busy} onClick={requestClose} className="console-button console-button-secondary">Close</button>{(needsReload || (!record && error)) && <button disabled={busy} onClick={() => setRetry(value => value + 1)} className="console-button console-button-secondary">Reload selection</button>}</div>
  </dialog>;
}
