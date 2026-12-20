import { useUnsavedClose } from "../../../hooks/useUnsavedClose";
import { useDialogModal } from "../../../hooks/useDialogModal";
import { useEffect, useRef, useState } from "react";
import { getDepartmentsApi, getStudentByIdApi, updateStudentApi } from "../../../api/students";
import { getStudentOfficialSelectionApi } from "../../../api/drives";

export default function ResolveEligibilityModal({ student, onClose, onSaved, onEditCriteria, onReviewSelection }) {
  const ref = useRef(null);
  const busyRef = useRef(false);
  const [record, setRecord] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [fields, setFields] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [verified, setVerified] = useState(false);
  const [retry, setRetry] = useState(0);
  const { markDirty, resetDirty, requestClose: close, confirmLeave } = useUnsavedClose(onClose, busyRef);
  useDialogModal(ref);
  useEffect(() => {
    let active = true;
    setError(null); setRecord(null); setVerified(false); resetDirty();
    Promise.all([getStudentByIdApi(student.studentId), getDepartmentsApi(), getStudentOfficialSelectionApi(student.PRN)]).then(([res, dept, selection]) => {
      if (!active) return;
      const current = { ...res.data, selection };
      setRecord(current); setDepartments(dept.data);
      setFields({ CGPA: current.CGPA ?? "", tenthPercentage: current.tenthPercentage ?? "", twelfthPercentage: current.twelfthPercentage ?? "", diplomaPercentage: current.diplomaPercentage ?? "", activeBacklogs: current.activeBacklogs, graduationYear: current.graduationYear, departmentId: current.department?.id ?? "", academicPathway: current.academicPathway });
    }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [student.studentId, student.PRN, retry, resetDirty]);
  const save = async e => {
    e.preventDefault();
    if (!record || busyRef.current || !verified) return;
    if (fields.tenthPercentage === "" || (fields.academicPathway === "HSC" && fields.twelfthPercentage === "") || (fields.academicPathway === "DIPLOMA" && fields.diplomaPercentage === "")) {
      setError("Enter valid 10th and pathway percentage marks before saving.");
      return;
    }
    busyRef.current = true; setBusy(true); setError(null);
    const payload = Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, key === "academicPathway" ? value : value === "" ? null : Number(value)]));
    // Only the student's real academic/profile data is corrected here. Eligibility
    // remains computed from the drive criteria and existing selection policy.
    try { await updateStudentApi(record.id, payload); }
    catch (err) { setError(err.message); busyRef.current = false; setBusy(false); return; }
    resetDirty();
    try { await onSaved(record); onClose(); }
    catch { setError("Student details were saved, but eligibility could not be refreshed. Close and refresh the roster."); }
    finally { busyRef.current = false; setBusy(false); }
  };
  return <dialog onChangeCapture={markDirty} ref={ref} aria-labelledby="resolve-eligibility-title" onCancel={e => { e.preventDefault(); close(); }} className="console-dialog console-form m-auto bg-white border rounded p-6 w-[720px] max-w-[95vw] max-h-[90vh] overflow-y-auto">
    <h2 id="resolve-eligibility-title" tabIndex={-1} className="font-bold">Review eligibility: {student.name} ({student.PRN})</h2>
    <div className="p-3 bg-amber-50 text-sm mt-3"><p className="font-semibold">Current reasons</p><ul className="list-disc ml-5">{student.reasons?.map(reason => <li key={reason}>{reason}</li>)}</ul></div>
    <p className="text-xs text-gray-600 mt-3">Correct verified data, such as cleared backlogs or updated marks, then eligibility is checked again automatically. Changes to student data apply across drives. Do not change genuine marks just to pass a cutoff.</p>
    {error && <div role="alert" className="bg-red-50 text-red-800 p-3 mt-3">{error}{!record && <button type="button" onClick={() => setRetry(n => n + 1)} className="underline ml-2">Retry</button>}</div>}
    {!record && !error && <p className="mt-3">Loading latest student data…</p>}
    {record && <form onSubmit={save} className="text-sm space-y-4 mt-4">
      <fieldset disabled={busy} className="grid sm:grid-cols-2 gap-3">
        {[["CGPA", "CGPA", 10, false], ["tenthPercentage", "10th %", 100, true], ["twelfthPercentage", "12th %", 100, fields.academicPathway === "HSC"], ["diplomaPercentage", "Diploma %", 100, fields.academicPathway === "DIPLOMA"], ["activeBacklogs", "Active backlogs", undefined, true], ["graduationYear", "Graduation year", 2100, true]].map(([key, label, max, req]) => <label key={key}>{label}<input type="number" value={fields[key]} min={key === "graduationYear" ? 2000 : 0} max={max} step={["activeBacklogs", "graduationYear"].includes(key) ? "1" : "0.01"} required={req} onChange={e => { setFields(prev => ({ ...prev, [key]: e.target.value })); setVerified(false); }} className="border rounded p-2 w-full block" /></label>)}
        <label>Department<select value={fields.departmentId} onChange={e => { setFields(prev => ({ ...prev, departmentId: e.target.value })); setVerified(false); }} className="block border rounded p-2 w-full">{departments.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
        <label>Academic pathway<select value={fields.academicPathway} onChange={e => { setFields(prev => ({ ...prev, academicPathway: e.target.value })); setVerified(false); }} className="block border rounded p-2 w-full"><option value="HSC">12th / HSC</option><option value="DIPLOMA">Diploma</option></select></label>
      </fieldset>
      {record.selection && <div className="p-3 bg-slate-100 text-xs"><p>This student has an official selection. Use the roster's participation exception action to approve participation for this drive, or review the original drive to correct an erroneous selection.</p><button type="button" disabled={busy} onClick={() => { if (confirmLeave()) onReviewSelection(record.selection.driveId); }} className="underline mt-2">Review official selection</button></div>}
      <p className="text-xs">If the recruiter changed the cutoff or permitted branches/years, update the drive criteria instead. That affects every student in this drive.</p>
      <button type="button" disabled={busy} onClick={() => { if (confirmLeave()) onEditCriteria(); }} className="underline text-xs">Edit criteria for the entire drive</button>
      <label className="flex gap-2 text-xs"><input type="checkbox" checked={verified} disabled={busy} onChange={e => setVerified(e.target.checked)} required />I verified these student details against the academic records.</label>
      <div className="flex justify-between"><button type="button" disabled={busy} onClick={close} className="console-button console-button-secondary">Close</button><button type="submit" disabled={busy || !verified} className="console-button console-button-primary">{busy ? "Saving and checking…" : "Save details and recheck eligibility"}</button></div>
    </form>}
    {!record && <button type="button" onClick={close} className="console-button console-button-secondary mt-4">Close</button>}
  </dialog>;
}
