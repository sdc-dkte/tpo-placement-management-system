import React, { useState, useEffect, useRef } from "react";
import {
  Briefcase,
  Calendar,
  MapPin,
  CheckCircle2,
  XCircle,
  Loader2,
} from "lucide-react";
import { checkEligibility } from "../../utils/eligibilityChecks";
import { getAllDrivesApi, getMyDriveEligibilityApi } from "../../api/drives";
import {
  DRIVE_STATUS_META,
  formatCTC,
  formatDriveDate,
  getInitials,
} from "../../utils/drives";

export default function StudentDrivesPage() {
  const generation = useRef(0);
  const retrying = useRef(new Set());
  const [drives, setDrives] = useState([]);
  const [eligibilityByDrive, setEligibilityByDrive] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [view, setView] = useState("active");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    generation.current += 1;
    retrying.current.clear();

    async function load() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await getAllDrivesApi({
          sortBy: "driveDate",
          sortOrder: "asc",
        });
        const activeDrives = (res.data || []).filter((d) =>
          view === "active" ? ["UPCOMING", "ONGOING"].includes(d.status) : ["COMPLETED", "CANCELLED"].includes(d.status)
        );
        if (!active) return;
        setDrives(activeDrives);

        const ids = activeDrives.filter(d => ["UPCOMING", "ONGOING"].includes(d.status)).map(d => d.id);
        setEligibilityByDrive(Object.fromEntries(ids.map(id => [id, { status: "loading" }])));
        setIsLoading(false);
        await checkEligibility(ids, getMyDriveEligibilityApi, (id, result) => {
          setEligibilityByDrive(previous => ({ ...previous, [id]: result }));
        }, () => active);

      } catch (err) {
        if (active) setError(err.message || "Failed to load drives noticeboard.");
      } finally {
        if (active) setIsLoading(false);
      }
    }

    load();
    return () => {
      active = false;
      generation.current += 1;
    };
  }, [view, retry]);

  const retryEligibility = async id => {
    if (retrying.current.has(id)) return;
    const currentGeneration = generation.current;
    retrying.current.add(id);
    setEligibilityByDrive(previous => ({ ...previous, [id]: { status: "loading" } }));
    await checkEligibility([id], getMyDriveEligibilityApi, (driveId, result) => {
      setEligibilityByDrive(previous => ({ ...previous, [driveId]: result }));
    }, () => currentGeneration === generation.current);
    if (currentGeneration === generation.current) retrying.current.delete(id);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#111827] tracking-tight">
          Campus Recruitment Drives
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Upcoming and ongoing campus visits with your live eligibility status.
        </p>
      </div>

      <div className="flex gap-3 text-sm"><button aria-pressed={view === "active"} onClick={() => setView("active")} className="border rounded px-3 py-2">Upcoming / ongoing</button><button aria-pressed={view === "past"} onClick={() => setView("past")} className="border rounded px-3 py-2">Past drives</button></div>
      {isLoading ? (
        <div className="p-12 text-center text-gray-500 bg-white border border-[#E5E7EB] rounded">
          <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-[#111827]" />
          <span className="text-xs">Loading campus recruitment drives...</span>
        </div>
      ) : error ? (
        <div className="p-4 bg-red-50 border border-red-200 rounded text-xs text-red-800">
          {error} <button onClick={() => setRetry(n => n + 1)} className="underline">Retry</button>
        </div>
      ) : drives.length === 0 ? (
        <div className="p-12 text-center text-gray-500 bg-white border border-[#E5E7EB] rounded">
          <Briefcase className="w-8 h-8 text-gray-400 mx-auto mb-2" />
          <span className="text-sm font-semibold text-gray-700 block">
            {view === "active" ? "No upcoming or ongoing campus recruitment drives." : "No past drives."}
          </span>
          <span className="text-xs text-gray-500 mt-1 block">
            New placement schedules will appear here once announced by the TPO.
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {drives.map((drive) => {
            const companyName = drive.companyName || drive.company?.name || "Recruiting Partner";
            const roleTitle = drive.jobRoleTitle || drive.jobRole?.title || drive.title;
            const criteria = drive.eligibilityCriteria;
            const statusMeta = DRIVE_STATUS_META[drive.status] || DRIVE_STATUS_META.UPCOMING;
            const check = eligibilityByDrive[drive.id];
            const myElig = check?.data;

            return (
              <div
                key={drive.id}
                className="bg-white border border-[#E5E7EB] rounded p-5 space-y-4 shadow-xs flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded bg-[#111827] text-[#FECC00] font-bold flex items-center justify-center shrink-0 border border-gray-700">
                        {getInitials(companyName)}
                      </div>
                      <div>
                        <h2 className="font-bold text-[#111827] text-sm">{companyName}</h2>
                        <span className="text-xs text-gray-600 block">{roleTitle}</span>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${statusMeta.badgeClass}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
                      {statusMeta.label}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-xs text-gray-600">
                    <div className="flex items-center gap-1.5 font-mono">
                      <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{formatDriveDate(drive.driveDate)}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>{drive.venue || "Venue TBD"}</span>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 border border-[#E5E7EB] rounded space-y-1 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-500 text-[11px] font-semibold uppercase">
                        Annual Package (CTC)
                      </span>
                      <span className="font-mono font-bold text-[#111827] tabular-nums text-sm">
                        {formatCTC(drive.packageLPA)}
                      </span>
                    </div>
                    {criteria && (
                      <div className="text-[11px] text-gray-600 pt-1 border-t border-gray-200 space-y-0.5">
                        <div>
                          CGPA ≥ {criteria.minimumCGPA ?? 0} • Max {criteria.maximumBacklogs ?? 0} Backlogs • 10th ≥ {criteria.minimumTenth ?? 0}%
                          {criteria.minimumTwelfth != null ? ` • 12th ≥ ${criteria.minimumTwelfth}%` : ""}
                          {criteria.minimumDiplomaPercentage != null ? ` • Diploma ≥ ${criteria.minimumDiplomaPercentage}%` : ""}
                        </div>
                        {drive.eligibleDepartments?.length > 0 && (
                          <div className="text-gray-500">
                            Branches: {drive.eligibleDepartments.map((d) => d.code || d.name).join(", ")}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#E5E7EB] space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    {view === "past" ? <span className="text-xs text-gray-500">Drive closed · Historical notice</span> : myElig ? (
                      myElig.isEligible ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{myElig.isExceptionApproved ? "Eligible · TPO exception" : "Eligible"}</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800 bg-red-50 border border-red-200 px-2.5 py-1 rounded-full">
                          <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                          <span>Not Eligible</span>
                        </span>
                      )
                    ) : (
                      <span className="text-[11px] text-gray-500" role="status">{check?.status === "loading" ? "Checking eligibility…" : "Eligibility unavailable"}</span>
                    )}

                    <span className="text-[10px] text-gray-400 font-mono shrink-0">
                      Clause 4.2
                    </span>
                  </div>
                  {view === "active" && check?.status === "error" && <p role="alert" className="text-xs text-red-700">{check.error} <button type="button" onClick={() => retryEligibility(drive.id)} className="underline">Retry eligibility</button></p>}
                  {myElig && !myElig.isEligible && myElig.reasons?.length > 0 && (
                    <p className="text-[11px] text-red-700 leading-snug">
                      {myElig.reasons.join(" ")}
                    </p>
                  )}
                  {myElig?.isExceptionApproved && <p className="text-[11px] text-gray-600">TPO approval applies to this drive only.{myElig.failedCriteria?.length ? ` Waived checks: ${myElig.failedCriteria.join(" ")}` : ""}</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
