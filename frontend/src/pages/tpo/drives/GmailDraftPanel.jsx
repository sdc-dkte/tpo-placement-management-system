import { useContext, useEffect, useRef, useState } from "react";
import { AuthContext } from "../../../context/authContextInstance";
import { getAllEligibleStudentsForDriveApi } from "../../../api/drives";
import { isEmailAddress, prepareGmailDrafts, renderDriveTemplate } from "../../../utils/gmailDrafts";
import { formatCTC, formatDriveDate } from "../../../utils/drives";

export default function GmailDraftPanel({ drive, subject, body, isEditing, rosterRevision = 0 }) {
  const { user } = useContext(AuthContext);
  const [sender, setSender] = useState(user?.email || "");
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [opened, setOpened] = useState([]);
  const [approved, setApproved] = useState(false);
  const requestSeqRef = useRef(0);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSeqRef.current += 1;
    };
  }, []);
  // Prepared URLs stay tied to the exact reviewed content and drive revision.
  const fingerprint = JSON.stringify([drive, subject, body, sender, rosterRevision]);
  const current = plan?.fingerprint === fingerprint ? plan : null;
  useEffect(() => {
    setOpened([]);
    setApproved(false);
  }, [fingerprint]);
  const prepare = async () => {
    if (busy) return;
    if (opened.length && !window.confirm("Some batches have already been opened in Gmail. Preparing again resets this list and may produce duplicate drafts if you open them again. Continue?")) return;
    const trimmedSender = sender.trim();
    const values = {
      company: drive.company?.name || drive.companyName || "Recruiting partner",
      role: drive.jobRole?.title || drive.jobRoleTitle || drive.title,
      ctc: formatCTC(drive.packageLPA),
      date: formatDriveDate(drive.driveDate, "Date to be announced"),
      venue: drive.venue || "Venue to be announced",
      deadline: formatDriveDate(drive.applicationDeadline, "Deadline to be announced"),
    };
    try {
      if (!isEmailAddress(trimmedSender)) throw new Error("Enter the Gmail / Google Workspace account you will send from.");
      const renderedSubject = renderDriveTemplate(subject, values);
      const renderedBody = renderDriveTemplate(body, values);
      if (!renderedSubject.trim() || /[\r\n]/.test(renderedSubject)) throw new Error("Enter a subject on one line.");
      if (!renderedBody.trim()) throw new Error("Enter an email body.");
    } catch (err) {
      setError(err.message);
      return;
    }
    const seq = ++requestSeqRef.current;
    setBusy(true); setError(null); setPlan(null); setApproved(false); setOpened([]);
    try {
      const response = await getAllEligibleStudentsForDriveApi(drive.id, { statusFilter: "eligible_only" });
      if (!mountedRef.current || seq !== requestSeqRef.current) return;
      const prepared = prepareGmailDrafts({ students: response.data || [], sender: trimmedSender, subject, body, values });
      setPlan({ ...prepared, fingerprint });
    } catch (err) {
      if (mountedRef.current && seq === requestSeqRef.current) setError(err.message || "Could not prepare Gmail batches.");
    } finally {
      if (mountedRef.current && seq === requestSeqRef.current) setBusy(false);
    }
  };
  return <div className="border-t pt-4 space-y-3 text-sm">
    <h3 className="font-bold">Open email drafts in Gmail</h3>
    <p className="text-xs text-gray-600">Students go in BCC. Your account goes in To. Review and send each batch inside Gmail. No email is sent by this portal.</p>
    <label className="block text-xs font-semibold">Gmail / Google Workspace sending account<input type="email" value={sender} disabled={busy} onChange={e => setSender(e.target.value)} placeholder="tpo@your-college.edu" className="block border rounded p-2 mt-1 w-full sm:max-w-sm" /></label>
    <p className="text-xs text-gray-500">Use the account you are signed into in Gmail. Confirm the From account when Gmail opens.</p>
    <button type="button" disabled={busy || isEditing || drive.status === "CANCELLED"} onClick={prepare} className="console-button console-button-primary">{busy ? "Checking recipients…" : "Prepare Gmail drafts"}</button>
    {isEditing && <p className="text-xs">Save or cancel template edits before preparing batches.</p>}
    {error && <p role="alert" className="p-3 bg-red-50 text-red-800">{error}</p>}
    {plan && !current && <p className="text-xs text-amber-900">The drive, roster or message changed. Prepare and review fresh Gmail batches.</p>}
    {current && <div className="space-y-3 border rounded p-3 bg-slate-50">
      <p>{current.recipientCount} unique recipients · {current.batches.length} Gmail batches · maximum 100 students per batch.</p>
      <p className="text-xs">Batches may be smaller to keep the Gmail link within the app’s URL size limit. Daily Gmail sending limits still apply.</p>
      {current.duplicates > 0 && <p className="text-xs">{current.duplicates} duplicate email addresses removed.</p>}
      {current.invalid.length > 0 && <div className="p-2 bg-amber-50 text-amber-950"><p>{current.invalid.length} students excluded because their email is missing or invalid:</p><ul className="text-xs">{current.invalid.map((s, i) => <li key={`${s.prn}-${i}`}>{s.name} · {s.prn}</li>)}</ul></div>}
      <div className="text-xs bg-white border rounded p-3"><p className="font-bold">Subject: {current.subject}</p><p className="whitespace-pre-wrap mt-2">{current.body}</p></div>
      {current.batches.length ? <>
        <label className="flex gap-2 text-xs"><input type="checkbox" checked={approved} onChange={e => setApproved(e.target.checked)} /><span>I reviewed this message and recipient count{current.invalid.length ? ", including the excluded students" : ""}. I will review the BCC list and From account inside Gmail.</span></label>
        <div className="flex flex-wrap gap-2">{current.batches.map((batch, i) => <a key={i} href={approved ? batch.url : undefined} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" aria-disabled={!approved} onClick={e => {
          if (!approved) { e.preventDefault(); return; }
          if (opened.includes(i) && !window.confirm("This batch was already opened. Opening it again may create a duplicate draft. Continue?")) { e.preventDefault(); return; }
          setOpened(prev => [...new Set([...prev, i])]);
        }} className={`border rounded px-3 py-2 text-xs font-semibold ${approved ? "bg-white text-blue-700 cursor-pointer" : "opacity-50"}`}>{opened.includes(i) ? "Reopen" : "Open"} batch {i + 1} in Gmail ({batch.recipients.length} students)</a>)}</div>
        <p className="text-xs text-gray-600">Opened batches: {opened.length}/{current.batches.length}. This does not confirm that a draft was saved or sent. Wait for Gmail to save it before closing the compose window. Opened tracking resets if you reload or prepare again.</p>
      </> : <p>No valid recipient emails. Check the eligible roster and student contact details.</p>}
    </div>}
  </div>;
}
