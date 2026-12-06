import React, { useState, useEffect } from "react";
import { Mail, Edit3, CheckCircle2, Clock, AlertCircle, Loader2 } from "lucide-react";
import {
  getDriveEmailCampaignsApi,
  createEmailCampaignApi,
  updateEmailCampaignApi,
} from "../../../api/drives";
import { formatCTC, formatDriveDate } from "../../../utils/drives";

function buildDefaults(drive) {
  const company = drive?.company?.name || drive?.companyName || "Recruiting Partner";
  const role = drive?.jobRole?.title || drive?.jobRoleTitle || drive?.title || "Graduate Trainee";
  const ctc = drive?.packageLPA ? formatCTC(drive.packageLPA) : "As Announced";
  const venue = drive?.venue || "DKTE Main Auditorium & Seminar Complex";
  const date = formatDriveDate(drive?.driveDate, "Date to be announced");

  return {
    subject: `[DKTE Placements] Campus Drive: ${company} (${ctc})`,
    body: `Dear {{student_name}} (PRN: {{prn}}),\n\nYou meet the academic criteria for the upcoming campus recruitment drive by ${company} for ${role} (${ctc}).\n\nSchedule: ${date}\nVenue: ${venue}\n\nPlease report in formal attire with your DKTE Student ID card.\n\nTraining & Placement Cell, DKTE`,
  };
}

export default function EmailOutreachCard({ drive, eligibleCount = 0 }) {
  const initialDefaults = buildDefaults(drive);

  const [campaign, setCampaign] = useState(null);
  const [subject, setSubject] = useState(initialDefaults.subject);
  const [body, setBody] = useState(initialDefaults.body);
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState(null);

  useEffect(() => {
    const nextDefaults = buildDefaults(drive);
    setCampaign(null);
    setSubject(nextDefaults.subject);
    setBody(nextDefaults.body);
    setIsEditing(false);
    setStatusMessage(null);

    if (!drive?.id) return;
    let active = true;

    getDriveEmailCampaignsApi(drive.id)
      .then((res) => {
        if (!active) return;
        const draft = (res?.data || []).find((c) => c.status !== "CANCELLED");
        if (draft) {
          setCampaign(draft);
          if (draft.subject) setSubject(draft.subject);
          if (draft.body) setBody(draft.body);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
    // Only reset/fetch when switching to a different drive
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drive?.id]);

  const handleSaveDraft = async () => {
    setIsSaving(true);
    setStatusMessage(null);
    try {
      if (campaign?.id) {
        const res = await updateEmailCampaignApi(campaign.id, { subject, body });
        if (res?.data) setCampaign(res.data);
      } else {
        const res = await createEmailCampaignApi({ driveId: drive.id, subject, body });
        setCampaign(res.data);
      }
      setIsEditing(false);
      setStatusMessage({ type: "success", text: "Outreach email draft saved." });
    } catch (err) {
      setStatusMessage({ type: "error", text: err.message || "Failed to save draft." });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="bg-white border border-[#E5E7EB] rounded p-5 space-y-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded bg-[#111827] text-[#FECC00] flex items-center justify-center">
            <Mail className="w-4 h-4" />
          </div>
          <div>
            <h2 className="font-bold text-xs text-[#111827] uppercase tracking-wider">
              Student Outreach Draft
            </h2>
            <p className="text-[11px] text-gray-500">
              {eligibleCount} eligible recipients • Supports {"{{student_name}}"}, {"{{prn}}"}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-slate-100 text-gray-700 border border-gray-300">
          <Clock className="w-3.5 h-3.5 text-gray-500" />
          <span>{campaign ? `Draft #${campaign.id} (${campaign.status})` : "Unsaved Draft"}</span>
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
        </div>
      )}

      {isEditing ? (
        <div className="p-3.5 bg-slate-50 border border-[#E5E7EB] rounded space-y-3">
          <div>
            <label className="block text-[11px] font-bold text-gray-700 mb-1">Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full text-xs px-3 py-2 bg-white border border-[#E5E7EB] rounded font-semibold focus:border-[#111827] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-gray-700 mb-1">Body</label>
            <textarea
              rows={6}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full text-xs p-3 bg-white border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none leading-relaxed"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsEditing(false)}
              className="px-3 py-1.5 border border-[#E5E7EB] rounded text-xs font-semibold text-gray-600 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveDraft}
              disabled={isSaving}
              className="px-4 py-1.5 bg-[#111827] text-white rounded text-xs font-bold hover:bg-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Draft</span>
            </button>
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
            onClick={() => setIsEditing(true)}
            className="text-xs font-semibold px-3 py-1.5 bg-white border border-[#E5E7EB] rounded hover:bg-slate-50 text-gray-700 flex items-center gap-1.5 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5 text-gray-500" />
            <span>Edit Draft</span>
          </button>
        )}
        <span className="text-[11px] text-gray-400 font-mono ml-auto">
          SMTP broadcast dispatch pending backend worker integration
        </span>
      </div>
    </section>
  );
}
