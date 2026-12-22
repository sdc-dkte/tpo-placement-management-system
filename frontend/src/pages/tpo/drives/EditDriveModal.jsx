import { useUnsavedClose } from "../../../hooks/useUnsavedClose";
import { useDialogModal } from "../../../hooks/useDialogModal";
import { useEffect, useRef, useState } from "react";
import { getDriveByIdApi, updateDriveApi } from "../../../api/drives";
import { getDepartmentsApi } from "../../../api/students";
import { driveDateInput, driveDatePayload } from "../../../utils/driveEdit";
export default function EditDriveModal({ driveId, onClose, onSaved }) {
  const ref = useRef(null);
  const busyRef = useRef(false);
  const originalDates = useRef({});
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState(null);
  const [departments, setDepartments] = useState(null);
  const [fields, setFields] = useState(null);
  const [criteria, setCriteria] = useState(null);
  const [years, setYears] = useState("");
  const [reload, setReload] = useState(0);
  const { markDirty, resetDirty, requestClose: close } = useUnsavedClose(onClose, busyRef);
  useDialogModal(ref);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    Promise.all([getDriveByIdApi(driveId), getDepartmentsApi()])
      .then(([driveRes, deptRes]) => {
        if (!active) return;
        const drive = driveRes.data;
        const eligibility = drive.eligibility;
        originalDates.current = { driveDate: drive.driveDate, applicationDeadline: drive.applicationDeadline };
        setFields({ title: drive.title, venue: drive.venue || "", hiringProcess: drive.hiringProcess || "", packageLPA: drive.packageLPA, driveDate: driveDateInput(drive.driveDate), applicationDeadline: driveDateInput(drive.applicationDeadline) });
        setCriteria({ ...eligibility });
        setYears((eligibility.graduationYears || []).join(", "));
        setDepartments(deptRes.data);
      })
      .catch(err => { if (active) setError(err.message || "Unable to load drive details."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [driveId, reload]);
  const save = async e => {
    e.preventDefault();
    if (busyRef.current || loading || saved || !fields || !departments) return;
    if (!fields.title.trim()) { setError("Drive title cannot be empty."); return; }
    const graduationYears = years.trim() ? years.split(/[\s,;]+/).filter(Boolean).map(Number) : [];
    if (graduationYears.some(y => !Number.isInteger(y) || y < 2000 || y > 2100)) { setError("Graduation years must be between 2000 and 2100."); return; }
    let driveDateIso;
    let deadlineIso;
    try {
      driveDateIso = driveDatePayload(fields.driveDate, originalDates.current.driveDate);
      deadlineIso = driveDatePayload(fields.applicationDeadline, originalDates.current.applicationDeadline);
    } catch (err) { setError(err.message); return; }
    if (driveDateIso && deadlineIso && deadlineIso > driveDateIso) { setError("Application deadline cannot be after the drive date."); return; }
    busyRef.current = true; setBusy(true); setError(null);
    try {
      await updateDriveApi(driveId, {
        ...fields, title: fields.title.trim(), venue: fields.venue.trim() || null, hiringProcess: fields.hiringProcess.trim() || null, packageLPA: Number(fields.packageLPA),
        driveDate: driveDateIso,
        applicationDeadline: deadlineIso,
        eligibility: {
          minimumCGPA: Number(criteria.minimumCGPA), maximumBacklogs: Number(criteria.maximumBacklogs), minimumTenth: Number(criteria.minimumTenth),
          minimumTwelfth: criteria.minimumTwelfth === "" || criteria.minimumTwelfth == null ? null : Number(criteria.minimumTwelfth),
          minimumDiplomaPercentage: criteria.minimumDiplomaPercentage === "" || criteria.minimumDiplomaPercentage == null ? null : Number(criteria.minimumDiplomaPercentage),
          departmentIds: criteria.departmentIds || [], graduationYears: [...new Set(graduationYears)],
          allowPreviousPlacement: criteria.allowPreviousPlacement,
        },
      });
    } catch (err) { setError(err.message); busyRef.current = false; setBusy(false); return; }
    resetDirty();
    setSaved(true);
    try { await onSaved(); onClose(); }
    catch { setError("Drive changes were saved, but the page could not refresh. Close and reload the drive before making further changes."); }
    finally { busyRef.current = false; setBusy(false); }
  };
  return <dialog onChangeCapture={markDirty} ref={ref} aria-labelledby="edit-drive-title" onCancel={e => { e.preventDefault(); close(); }} className="console-dialog console-form m-auto bg-white border rounded p-6 w-[760px] max-w-[95vw] max-h-[90vh] overflow-y-auto">
    <h2 id="edit-drive-title" tabIndex={-1} className="font-bold">Edit drive and eligibility</h2>
    <p className="text-xs mt-2">Details and criteria are saved together. Eligibility is recalculated; existing official selections remain recorded.</p>
    {loading && <p role="status" className="mt-4 text-sm text-gray-500">Loading drive details…</p>}
    {error && <p role="alert" className="bg-red-50 p-3 mt-3">{error}{!fields && <button type="button" disabled={loading} onClick={() => setReload(n => n + 1)} className="underline ml-2">Retry loading drive</button>}</p>}
    {fields && <form onSubmit={save} className="space-y-4 mt-4 text-sm"><fieldset disabled={busy || saved} className="space-y-4 disabled:opacity-60">
      <h3 className="font-semibold text-gray-900">Drive details</h3>
      <div className="grid sm:grid-cols-2 gap-3">{[
        ["title", "Drive title", "text"], ["venue", "Venue", "text"], ["packageLPA", "CTC (₹ LPA)", "number"], ["driveDate", "Drive date and time", "datetime-local"], ["applicationDeadline", "Application deadline", "datetime-local"],
      ].map(([key, label, type]) => <label key={key}>{label}<input type={type} value={fields[key]} required={["title", "packageLPA"].includes(key)} min={type === "number" ? "0.01" : undefined} step={type === "number" ? "0.01" : undefined} onChange={e => setFields(prev => ({ ...prev, [key]: e.target.value }))} className="block border rounded p-2 w-full" /></label>)}</div>
      <label className="block">Hiring process<textarea value={fields.hiringProcess} onChange={e => setFields(prev => ({ ...prev, hiringProcess: e.target.value }))} rows={3} className="w-full rounded border border-gray-200 p-2 mt-1" /></label>
      <h3 className="border-t border-gray-200 pt-4 font-semibold text-gray-900">Eligibility criteria</h3>
      <div className="grid sm:grid-cols-2 gap-3">{[
        ["minimumCGPA", "Minimum CGPA", 10], ["maximumBacklogs", "Maximum backlogs", 100], ["minimumTenth", "Minimum 10th %", 100], ["minimumTwelfth", "Minimum 12th % (blank: no cutoff)", 100], ["minimumDiplomaPercentage", "Minimum diploma % (blank: no cutoff)", 100],
      ].map(([key, label, max]) => <label key={key}>{label}<input type="number" min="0" max={max} step={key === "maximumBacklogs" ? "1" : "0.01"} required={!["minimumTwelfth", "minimumDiplomaPercentage"].includes(key)} value={criteria[key] ?? ""} onChange={e => setCriteria(prev => ({ ...prev, [key]: e.target.value }))} className="block border rounded p-2 w-full" /></label>)}</div>
      <label className="block">Graduation years (comma separated; blank: all years)<input value={years} onChange={e => setYears(e.target.value)} className="block border rounded p-2 w-full" /></label>
      <fieldset className="border rounded p-3"><legend>Eligible departments (none selected: all departments)</legend>{departments?.map(dept => <label key={dept.id} className="flex gap-2 py-1"><input type="checkbox" checked={criteria.departmentIds?.includes(dept.id) || false} onChange={e => setCriteria(prev => ({ ...prev, departmentIds: e.target.checked ? [...(prev.departmentIds || []), dept.id] : prev.departmentIds.filter(id => id !== dept.id) }))} />{dept.name}</label>)}</fieldset>
      <p className="p-3 bg-amber-50 text-xs">The existing previous-placement setting is preserved. Recording a second official selection is prohibited by the single-offer policy.</p>
    </fieldset><div className="flex justify-between"><button type="button" disabled={busy} onClick={close} className="console-button console-button-secondary">{saved ? "Close" : "Cancel"}</button><button type="submit" disabled={busy || saved} className="console-button console-button-primary">{busy ? "Saving…" : saved ? "Saved" : "Save drive and criteria"}</button></div></form>}
    {!fields && <button type="button" onClick={close} className="console-button console-button-secondary mt-4">Cancel</button>}
  </dialog>;
}
