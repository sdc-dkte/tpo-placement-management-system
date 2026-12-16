import { useEffect, useRef, useState } from "react";
import { approveDriveExceptionApi, getStudentDriveEligibilityApi, revokeDriveExceptionApi } from "../../../api/drives";
import { APPROVAL_REASONS, REVOCATION_REASONS, buildReasonPayload, requireExceptionContract } from "../../../utils/placementActions";
import { useUnsavedClose } from "../../../hooks/useUnsavedClose";

export default function EligibilityExceptionModal({ drive, student, onClose, onSaved }) {
  const dialogRef = useRef(null);
  const busyRef = useRef(false);
  const [current, setCurrent] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [reasonCode, setReasonCode] = useState("");
  const [reasonDetails, setReasonDetails] = useState("");
  const [retry, setRetry] = useState(0);
  const [needsReload, setNeedsReload] = useState(false);
  const { markDirty, resetDirty, requestClose } = useUnsavedClose(onClose, busyRef);
  useEffect(() => {
    dialogRef.current?.showModal();
    dialogRef.current?.querySelector("h2")?.focus({ preventScroll: true });
    if (dialogRef.current) dialogRef.current.scrollTop = 0;
    let active = true;
    setCurrent(null); setError(null); setReasonCode(""); setReasonDetails(""); resetDirty();
    getStudentDriveEligibilityApi(drive.id, student.studentId).then(res => {
      if (active) { setCurrent(requireExceptionContract(res.data)); setNeedsReload(false); }
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [drive.id, student.studentId, retry, resetDirty]);
  const revoking = current?.isExceptionApproved === true;
  const reasons = revoking ? REVOCATION_REASONS : APPROVAL_REASONS;
  const canApprove = ["UPCOMING", "ONGOING"].includes(current?.status);
  const submit = async event => {
    event.preventDefault();
    if (busyRef.current || !current || needsReload) return;
    let payload;
    try { payload = buildReasonPayload(reasonCode, reasonDetails, reasons); }
    catch (err) { setError(err.message); return; }
    busyRef.current = true; setBusy(true); setError(null);
    try {
      const save = revoking ? revokeDriveExceptionApi : approveDriveExceptionApi;
      await save(drive.id, student.studentId, payload);
    } catch (err) {
      setError(`${err.message} Reload eligibility before trying again.`);
      setNeedsReload(true); busyRef.current = false; setBusy(false); return;
    }
    resetDirty();
    try { await onSaved(revoking ? "Eligibility exception revoked." : "Eligibility exception approved for this drive."); onClose(); }
    catch { setError("The exception was saved, but the roster could not be refreshed. Close and refresh the roster."); setNeedsReload(true); }
    finally { busyRef.current = false; setBusy(false); }
  };
  return <dialog ref={dialogRef} aria-labelledby="exception-title" onCancel={event => { event.preventDefault(); requestClose(); }} className="console-dialog console-form m-auto bg-white border rounded p-6 w-[600px] max-w-[95vw] max-h-[90vh] overflow-y-auto">
    <h2 id="exception-title" tabIndex={-1} className="font-bold">{revoking ? "Manage" : "Approve"} participation exception</h2>
    <p className="text-sm mt-2">{student.name} · {student.PRN} · {drive.title}</p>
    {error && <p role="alert" className="p-3 mt-3 bg-red-50 text-red-800 text-sm">{error}</p>}
    {!current && !error && <p className="mt-3" role="status">Loading current eligibility…</p>}
    {current && <form onSubmit={submit} onChange={markDirty} className="space-y-4 mt-4 text-sm">
      <p>{current.isEligible ? (revoking ? "Eligible through a TPO-approved exception." : "Currently eligible under the drive criteria.") : "Currently ineligible for this drive."}</p>
      {current.exception && <p className="text-xs">Approval reason: {APPROVAL_REASONS.find(([code]) => code === current.exception.reasonCode)?.[1] || current.exception.reasonCode}{current.exception.reasonDetails ? ` · ${current.exception.reasonDetails}` : ""}</p>}
      {!!current.failedCriteria?.length && <div className="p-3 bg-amber-50"><p className="font-semibold">Underlying eligibility checks</p><ul className="list-disc ml-5">{current.failedCriteria.map(reason => <li key={reason}>{reason}</li>)}</ul></div>}
      <p className="text-xs text-gray-600">This changes participation in this drive only. Academic records and existing selections are retained. An exception does not permit recording a second official selection. Recording a selection for waived criteria still needs backend support.</p>
      {!revoking && !canApprove && <p className="text-amber-900">Approval requires an upcoming or ongoing drive.</p>}
      <fieldset disabled={busy || needsReload || (!revoking && !canApprove)} className="space-y-3">
        <label className="block">{revoking ? "Revocation reason" : "Approval reason"}<select required value={reasonCode} onChange={event => setReasonCode(event.target.value)} className="block w-full border rounded p-2 mt-1"><option value="">Choose a reason</option>{reasons.map(([code, label]) => <option key={code} value={code}>{label}</option>)}</select></label>
        {reasonCode === "OTHER" && <label className="block">Reason details<textarea required value={reasonDetails} onChange={event => setReasonDetails(event.target.value)} className="block w-full border rounded p-2 mt-1" /></label>}
        <button className={`console-button console-button-${revoking ? "danger" : "primary"}`} disabled={!reasonCode || (reasonCode === "OTHER" && !reasonDetails.trim())}>{busy ? "Saving…" : revoking ? "Revoke exception" : "Approve for this drive"}</button>
      </fieldset>
    </form>}
    <div className="flex justify-between gap-3 mt-4"><button disabled={busy} onClick={requestClose} className="console-button console-button-secondary">Close</button>{(needsReload || (!current && error)) && <button disabled={busy} onClick={() => setRetry(value => value + 1)} className="console-button console-button-secondary">Reload eligibility</button>}</div>
  </dialog>;
}
