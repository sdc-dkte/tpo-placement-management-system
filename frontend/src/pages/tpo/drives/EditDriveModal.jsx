import { useUnsavedClose } from "../../../hooks/useUnsavedClose";
import { useDialogModal } from "../../../hooks/useDialogModal";
import { useEffect, useRef, useState } from "react";
import { updateDriveApi } from "../../../api/drives";
import { getDepartmentsApi } from "../../../api/students";

const localDate = value => {
  if (!value) return "";
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const toIsoDate = value => {
  if (!value) return null;
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) throw new Error("Enter a valid date and time.");
  return date.toISOString();
};
export default function EditDriveModal({ drive, onClose, onSaved }) {
  const ref = useRef(null);
  const busyRef = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [departments, setDepartments] = useState(null);
  const [fields, setFields] = useState({ title: drive.title, venue: drive.venue || "", packageLPA: drive.packageLPA, driveDate: localDate(drive.driveDate), applicationDeadline: localDate(drive.applicationDeadline) });
  const [criteria, setCriteria] = useState({ ...drive.eligibility });
  const [years, setYears] = useState((drive.eligibility?.graduationYears || []).join(", "));
  const [reload, setReload] = useState(0);
  const { markDirty, resetDirty, requestClose: close } = useUnsavedClose(onClose, busyRef);
  useDialogModal(ref);
  useEffect(() => {
    let active = true;
    getDepartmentsApi().then(res => { if (active) { setDepartments(res.data); setError(null); } }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [reload]);
  const save = async e => {
    e.preventDefault();
    if (busyRef.current || !departments) return;
    const graduationYears = years.trim() ? years.split(/[\s,;]+/).filter(Boolean).map(Number) : [];
    if (graduationYears.some(y => !Number.isInteger(y) || y < 2000 || y > 2100)) { setError("Graduation years must be between 2000 and 2100."); return; }
    let driveDateIso;
    let deadlineIso;
    try {
      driveDateIso = toIsoDate(fields.driveDate);
      deadlineIso = toIsoDate(fields.applicationDeadline);
    } catch (err) { setError(err.message); return; }
    busyRef.current = true; setBusy(true); setError(null);
    try {
      await updateDriveApi(drive.id, {
        ...fields, title: fields.title.trim(), venue: fields.venue.trim() || null, packageLPA: Number(fields.packageLPA),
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
    try { await onSaved(); onClose(); }
    catch { setError("Drive changes were saved, but the page could not refresh. Close and reload the drive before making further changes."); }
    finally { busyRef.current = false; setBusy(false); }
  };
  return <dialog onChangeCapture={markDirty} ref={ref} aria-labelledby="edit-drive-title" onCancel={e => { e.preventDefault(); close(); }} className="console-dialog console-form m-auto bg-white border rounded p-6 w-[760px] max-w-[95vw] max-h-[90vh] overflow-y-auto">
    <h2 id="edit-drive-title" tabIndex={-1} className="font-bold">Edit drive and eligibility</h2>
    <p className="text-xs mt-2">Details and criteria are saved together. Eligibility is recalculated; existing official selections remain recorded.</p>
    {error && <p role="alert" className="bg-red-50 p-3 mt-3">{error}{!departments && <button type="button" onClick={() => setReload(n => n + 1)} className="underline ml-2">Retry departments</button>}</p>}
    <form onSubmit={save} className="space-y-4 mt-4 text-sm"><fieldset disabled={busy || !departments} className="space-y-4 disabled:opacity-60">
      <div className="grid sm:grid-cols-2 gap-3">{[
        ["title", "Drive title", "text"], ["venue", "Venue", "text"], ["packageLPA", "CTC (₹ LPA)", "number"], ["driveDate", "Drive date and time", "datetime-local"], ["applicationDeadline", "Application deadline", "datetime-local"],
      ].map(([key, label, type]) => <label key={key}>{label}<input type={type} value={fields[key]} required={["title", "packageLPA"].includes(key)} min={type === "number" ? "0.01" : undefined} step={type === "number" ? "0.01" : undefined} onChange={e => setFields(prev => ({ ...prev, [key]: e.target.value }))} className="block border rounded p-2 w-full" /></label>)}</div>
      <div className="grid sm:grid-cols-2 gap-3">{[
        ["minimumCGPA", "Minimum CGPA", 10], ["maximumBacklogs", "Maximum backlogs", 100], ["minimumTenth", "Minimum 10th %", 100], ["minimumTwelfth", "Minimum 12th % (blank: no cutoff)", 100], ["minimumDiplomaPercentage", "Minimum diploma % (blank: no cutoff)", 100],
      ].map(([key, label, max]) => <label key={key}>{label}<input type="number" min="0" max={max} step={key === "maximumBacklogs" ? "1" : "0.01"} required={!["minimumTwelfth", "minimumDiplomaPercentage"].includes(key)} value={criteria[key] ?? ""} onChange={e => setCriteria(prev => ({ ...prev, [key]: e.target.value }))} className="block border rounded p-2 w-full" /></label>)}</div>
      <label className="block">Graduation years (comma separated; blank: all years)<input value={years} onChange={e => setYears(e.target.value)} className="block border rounded p-2 w-full" /></label>
      <fieldset className="border rounded p-3"><legend>Eligible departments (none selected: all departments)</legend>{departments?.map(dept => <label key={dept.id} className="flex gap-2 py-1"><input type="checkbox" checked={criteria.departmentIds?.includes(dept.id) || false} onChange={e => setCriteria(prev => ({ ...prev, departmentIds: e.target.checked ? [...(prev.departmentIds || []), dept.id] : prev.departmentIds.filter(id => id !== dept.id) }))} />{dept.name}</label>)}</fieldset>
      <p className="p-3 bg-amber-50 text-xs">The existing previous-placement setting is preserved. Recording a second official selection is prohibited by the single-offer policy.</p>
    </fieldset><div className="flex justify-between"><button type="button" disabled={busy} onClick={close} className="console-button console-button-secondary">Cancel</button><button type="submit" disabled={busy || !departments} className="console-button console-button-primary">{busy ? "Saving…" : "Save drive and criteria"}</button></div></form>
  </dialog>;
}
