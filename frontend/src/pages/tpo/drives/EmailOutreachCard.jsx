import { useBlocker } from "react-router-dom";
import React, { useState, useEffect, useRef } from "react";
import { Mail, Edit3, CheckCircle2, Clock, AlertCircle, Loader2 } from "lucide-react";
import {
  getDriveEmailCampaignsApi,
  createEmailCampaignApi,
  updateEmailCampaignApi,
} from "../../../api/drives";
import { ConsoleButton } from "../../../components/console/ConsoleUI";
import GmailDraftPanel from "./GmailDraftPanel";

function buildDefaults() {
  return {
    subject: "[DKTE Placements] Campus Drive: {{company}} ({{ctc}})",
    body: "Dear students,\n\nYou are eligible to participate in the campus recruitment drive by {{company}} for {{role}} ({{ctc}}).\n\nSchedule: {{date}}\nVenue: {{venue}}\nApplication deadline: {{deadline}}\n\nPlease report in formal attire with your DKTE Student ID card.\n\nTraining & Placement Cell, DKTE",
  };
}

export default function EmailOutreachCard({ drive, eligibleCount = 0, rosterRevision = 0, embedded = false }) {
  const savingRef = useRef(false);
  const driveIdRef = useRef(drive?.id);
  useEffect(() => {
    driveIdRef.current = drive?.id;
    return () => { driveIdRef.current = null; };
  }, [drive?.id]);
  const initialDefaults = buildDefaults();

  const [campaign, setCampaign] = useState(null);
  const [subject, setSubject] = useState(initialDefaults.subject);
  const [body, setBody] = useState(initialDefaults.body);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [loadRetry, setLoadRetry] = useState(0);
  const [saved, setSaved] = useState(initialDefaults);

  const hasUnsavedEdits = isEditing && (subject !== saved.subject || body !== saved.body);

  const blocker = useBlocker(hasUnsavedEdits || isSaving);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (savingRef.current) {
      blocker.reset();
      setStatusMessage({ type: "error", text: "Wait for the template save to finish before leaving this drive." });
    } else if (window.confirm("Discard unsaved email template changes and leave this drive?")) {
      blocker.proceed();
    } else {
      blocker.reset();
    }
  }, [blocker]);

  useEffect(() => {
    if (!hasUnsavedEdits && !isSaving) return;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [hasUnsavedEdits, isSaving]);

  useEffect(() => {
    const nextDefaults = buildDefaults();
    setCampaign(null);
    setSubject(nextDefaults.subject);
    setBody(nextDefaults.body);
    setIsEditing(false);
    setStatusMessage(null);
    setLoaded(false);
    setLoadError(false);
    setSaved(nextDefaults);

    if (!drive?.id) return;
    let active = true;

    getDriveEmailCampaignsApi(drive.id)
      .then((res) => {
        if (!active) return;
        const draft = (res?.data || []).find((c) => c.status === "DRAFT");
        if (draft) {
          setCampaign(draft);
          if (draft.subject) setSubject(draft.subject);
          if (draft.body) setBody(draft.body);
          setSaved({ subject: draft.subject || nextDefaults.subject, body: draft.body || nextDefaults.body });
        }
        setLoaded(true);
      })
      .catch(err => {
        if (active) {
          setLoadError(true);
          setStatusMessage({ type: "error", text: `Saved templates could not be loaded: ${err.message}.` });
        }
      });

    return () => {
      active = false;
    };
  }, [drive?.id, loadRetry]);

  const handleSaveDraft = async () => {
    if (!loaded || savingRef.current) return;
    if (!subject.trim() || !body.trim()) {
      setStatusMessage({ type: "error", text: "Subject and body cannot be empty." });
      return;
    }
    const targetDriveId = drive?.id;
    savingRef.current = true;
    setIsSaving(true);
    setStatusMessage(null);
    try {
      if (campaign?.id) {
        const res = await updateEmailCampaignApi(campaign.id, { subject, body });
        if (driveIdRef.current === targetDriveId && res?.data) setCampaign(res.data);
      } else {
        const res = await createEmailCampaignApi({ driveId: targetDriveId, subject, body });
        if (driveIdRef.current === targetDriveId) setCampaign(res.data);
      }
      if (driveIdRef.current !== targetDriveId) return;
      setSaved({ subject, body });
      setIsEditing(false);
      setStatusMessage({ type: "success", text: "Outreach template saved in the placement portal." });
    } catch (err) {
      if (driveIdRef.current === targetDriveId) {
        setStatusMessage({ type: "error", text: err.message || "Failed to save draft." });
      }
    } finally {
      savingRef.current = false;
      if (driveIdRef.current === targetDriveId) setIsSaving(false);
    }
  };

  return (
    <section className={embedded ? "space-y-4 pt-2 border-t border-[#E5E7EB]" : "bg-white border border-[#E5E7EB] rounded p-5 space-y-4"}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-[#111827] text-[#FECC00] flex items-center justify-center">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-bold text-xs text-[#111827] uppercase tracking-wider">
              Student Outreach Template
            </h2>
            <p className="text-[11px] text-gray-500">
              {eligibleCount} eligible students · Shared BCC email template
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-gray-700 border border-gray-300">
          <Clock className="w-3.5 h-3.5 text-gray-500" />
          <span>{campaign ? `Template #${campaign.id} (${campaign.status})` : "Default template"}</span>
        </span>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded text-xs flex items-center gap-2 border ${
            statusMessage.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-red-50 border-red-200 text-red-900"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{statusMessage.text}</span>
          {loadError && !loaded && (
            <button
              type="button"
              onClick={() => setLoadRetry((n) => n + 1)}
              className="ml-auto underline font-semibold shrink-0 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      <p className="text-xs text-gray-500">Placeholders: {"{{company}}, {{role}}, {{ctc}}, {{date}}, {{venue}}, {{deadline}}"}. Values are filled from the current drive when preparing Gmail batches. Use “Dear students” for a shared BCC message.</p>
      {isEditing ? (
        <div className="p-3.5 bg-slate-50 border border-[#E5E7EB] rounded space-y-3">
          <div>
            <label htmlFor="outreach-subject" className="block text-[11px] font-bold text-gray-700 mb-1">Subject</label>
            <input
              id="outreach-subject"
              type="text"
              disabled={isSaving}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-white border border-[#E5E7EB] rounded font-semibold focus:border-[#111827] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="outreach-body" className="block text-[11px] font-bold text-gray-700 mb-1">Body</label>
            <textarea
              id="outreach-body"
              rows={6}
              disabled={isSaving}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full text-xs p-3 bg-white border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none leading-relaxed"
            />
          </div>

          <div className="flex justify-end gap-2">
            <ConsoleButton
              disabled={isSaving || !loaded}
              onClick={() => {
                if (hasUnsavedEdits && !window.confirm("Discard unsaved email template changes?")) return;
                setSubject(saved.subject);
                setBody(saved.body);
                setIsEditing(false);
              }}
            >
              Cancel
            </ConsoleButton>
            <ConsoleButton
              variant="primary"
              onClick={handleSaveDraft}
              disabled={isSaving || !loaded}
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save template</span>
            </ConsoleButton>
          </div>
        </div>
      ) : (
        <div className="p-3.5 bg-slate-50 border border-[#E5E7EB] rounded text-xs text-gray-700 space-y-2">
          <div className="font-bold text-[#111827] border-b border-gray-200 pb-1.5">
            Subject: {subject}
          </div>
          <div className="text-[11px] text-gray-700 leading-relaxed whitespace-pre-wrap">
            {body}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {!isEditing && (
          <button
            type="button"
            disabled={!loaded}
            onClick={() => setIsEditing(true)}
            className="console-button console-button-secondary"
          >
            <Edit3 className="w-3.5 h-3.5 text-gray-500" />
            <span>Edit template</span>
          </button>
        )}
        <button
          type="button"
          disabled={isSaving || !loaded}
          onClick={() => {
            const defaults = buildDefaults();
            if (hasUnsavedEdits && (subject !== defaults.subject || body !== defaults.body) && !window.confirm("Replace your unsaved template edits with the default batch template?")) return;
            setSubject(defaults.subject);
            setBody(defaults.body);
            setIsEditing(true);
          }}
          className="text-xs underline"
        >
          Use default batch template
        </button>
        <span className="text-[11px] text-gray-500 font-mono ml-auto">
          {isEditing ? "Save template here, then open each prepared batch in Gmail." : "Prepare Gmail batches below to open BCC drafts."}
        </span>
      </div>
      <GmailDraftPanel drive={drive} rosterRevision={rosterRevision} subject={subject} body={body} isEditing={isEditing || isSaving || !loaded} />
    </section>
  );
}
