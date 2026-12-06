import React, { useState, useMemo } from "react";
import { Users, Award, Search, Lock, ClipboardPaste } from "lucide-react";
import { formatCTC, getDeptLabel } from "../../../utils/drives";

const SELECTION_BADGE = {
  SELECTED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  OFFER_ACCEPTED: "bg-emerald-100 text-emerald-800 border-emerald-300",
  OFFER_DECLINED: "bg-slate-100 text-slate-700 border-slate-300",
};

function filterByQuery(list, queryText) {
  const q = queryText.trim().toLowerCase();
  if (!q) return list;
  return list.filter((student) => {
    const prn = (student.PRN || student.prn || "").toLowerCase();
    const name = (student.name || student.user?.name || "").toLowerCase();
    const dept = getDeptLabel(student).toLowerCase();
    return prn.includes(q) || name.includes(q) || dept.includes(q);
  });
}

export default function CandidateRosterTable({
  eligibleStudents = [],
  placedStudents = [],
  cohortLabel,
  isLoading = false,
  onOpenBulkPrnModal,
}) {
  const [activeSubTab, setActiveSubTab] = useState("eligible");
  const [searchFilter, setSearchFilter] = useState("");

  const filteredEligible = useMemo(
    () => filterByQuery(eligibleStudents, searchFilter),
    [eligibleStudents, searchFilter]
  );

  const filteredPlaced = useMemo(
    () => filterByQuery(placedStudents, searchFilter),
    [placedStudents, searchFilter]
  );

  const tabs = [
    { key: "eligible", label: `All Eligible Candidates (${eligibleStudents.length})`, icon: <Users className="w-4 h-4" /> },
    { key: "placed", label: `Selected / Placed (${placedStudents.length})`, icon: <Award className="w-4 h-4 text-emerald-600" /> },
  ];

  return (
    <section className="bg-white border border-[#E5E7EB] rounded shadow-xs p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-[#E5E7EB]">
        <div className="flex items-center gap-6 text-xs">
          {tabs.map(({ key, label, icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveSubTab(key)}
              className={`pb-3 font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeSubTab === key
                  ? "border-b-2 border-[#FECC00] text-[#111827] font-bold"
                  : "text-gray-500 hover:text-[#111827]"
              }`}
            >
              {icon}
              <span>{label}</span>
            </button>
          ))}
        </div>

        {cohortLabel && <span className="text-xs text-gray-500 font-mono">{cohortLabel}</span>}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="relative w-72">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-gray-400" />
          <input
            type="text"
            placeholder="Filter by PRN, Name, or Department..."
            value={searchFilter}
            onChange={(e) => setSearchFilter(e.target.value)}
            className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-[#E5E7EB] rounded text-xs focus:outline-none focus:border-[#111827]"
          />
        </div>
        <span className="text-xs text-gray-500 font-mono">
          Showing {activeSubTab === "eligible" ? filteredEligible.length : filteredPlaced.length} records
        </span>
      </div>

      {activeSubTab === "eligible" ? (
        <div className="overflow-x-auto border border-[#E5E7EB] rounded">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-gray-600 font-semibold border-b border-[#E5E7EB]">
                <th className="py-2.5 px-3">PRN NUMBER</th>
                <th className="py-2.5 px-3">CANDIDATE NAME</th>
                <th className="py-2.5 px-3">DEPARTMENT</th>
                <th className="py-2.5 px-3 text-right">CGPA</th>
                <th className="py-2.5 px-3 text-center">10TH / 12TH %</th>
                <th className="py-2.5 px-3 text-center">STATUS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E7EB]">
              {isLoading ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-gray-500">
                    Evaluating dynamic eligibility criteria...
                  </td>
                </tr>
              ) : filteredEligible.length === 0 ? (
                <tr>
                  <td colSpan="6" className="py-8 text-center text-gray-500">
                    No eligible candidates match the current filter.
                  </td>
                </tr>
              ) : (
                filteredEligible.map((student) => {
                  const prn = student.PRN || student.prn;
                  const cgpa = student.CGPA ?? student.cgpa;
                  const tenth = student.tenthPercentage != null ? `${student.tenthPercentage}%` : "—";
                  const twelfth =
                    student.twelfthPercentage != null
                      ? `${student.twelfthPercentage}%`
                      : student.diplomaPercentage != null
                      ? `${student.diplomaPercentage}% (Dip)`
                      : "—";

                  return (
                    <tr key={student.studentId || student.id || prn} className="hover:bg-slate-50">
                      <td className="py-3 px-3 font-mono font-bold text-[#111827]">{prn}</td>
                      <td className="py-3 px-3 font-medium text-[#111827]">
                        {student.name || student.user?.name || "Student"}
                      </td>
                      <td className="py-3 px-3 text-gray-600">{getDeptLabel(student)}</td>
                      <td className="py-3 px-3 text-right font-mono font-bold text-[#111827] tabular-nums">
                        {cgpa != null ? Number(cgpa).toFixed(2) : "—"}
                      </td>
                      <td className="py-3 px-3 text-center font-mono tabular-nums text-gray-600">
                        {tenth} / {twelfth}
                      </td>
                      <td className="py-3 px-3 text-center font-mono text-[11px] font-semibold">
                        <span className="inline-flex items-center px-2 py-0.5 rounded bg-slate-100 text-gray-800 border border-gray-200">
                          ELIGIBLE
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-3 bg-amber-50 border border-amber-300 rounded text-xs flex flex-wrap items-center justify-between text-amber-950 gap-2">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-800 shrink-0" />
              <span>
                <strong>DKTE Clause 4.2 Lockdown:</strong> Placed students are automatically locked from subsequent campus drives.
              </span>
            </div>
            <span className="font-mono text-[10px] font-bold bg-amber-200 text-amber-900 px-2 py-0.5 rounded">
              POLICY ACTIVE
            </span>
          </div>

          <div className="overflow-x-auto border border-[#E5E7EB] rounded">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 text-gray-600 font-semibold border-b border-[#E5E7EB]">
                  <th className="py-2.5 px-3">PRN NUMBER</th>
                  <th className="py-2.5 px-3">CANDIDATE NAME</th>
                  <th className="py-2.5 px-3">DEPARTMENT</th>
                  <th className="py-2.5 px-3 text-right">CONFIRMED CTC</th>
                  <th className="py-2.5 px-3">SELECTION STATUS</th>
                  <th className="py-2.5 px-3 text-center">LOCKDOWN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {filteredPlaced.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-gray-500">
                      No selections recorded yet for this recruitment drive.
                      <div className="mt-3">
                        <button
                          type="button"
                          onClick={onOpenBulkPrnModal}
                          className="text-xs font-bold text-[#111827] bg-[#FECC00] hover:bg-[#E5B800] px-3.5 py-1.5 rounded cursor-pointer shadow-xs inline-flex items-center gap-1.5"
                        >
                          <ClipboardPaste className="w-3.5 h-3.5" />
                          <span>Paste Selected PRNs</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredPlaced.map((student) => {
                    const prn = student.PRN || student.prn;
                    const status = student.status || "SELECTED";
                    const badgeClass = SELECTION_BADGE[status] || SELECTION_BADGE.SELECTED;

                    return (
                      <tr key={student.id || prn} className="hover:bg-slate-50">
                        <td className="py-3 px-3 font-mono font-bold text-[#111827]">{prn}</td>
                        <td className="py-3 px-3 font-medium text-[#111827]">
                          {student.name || student.user?.name || "Placed Student"}
                        </td>
                        <td className="py-3 px-3 text-gray-600">{getDeptLabel(student)}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-[#111827] tabular-nums">
                          {formatCTC(student.packageLPA)}
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badgeClass}`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center font-mono">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded">
                            <Lock className="w-3 h-3 text-amber-800" />
                            CLAUSE 4.2 LOCKED
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
