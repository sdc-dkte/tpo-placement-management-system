import React, { useState, useMemo } from "react";
import { Users, Award, Lock, ClipboardPaste } from "lucide-react";
import { ConsoleButton, ConsoleFilterTabs, ConsoleSearch } from "../../../components/console/ConsoleUI";
import Pagination from "../student-directory/Pagination";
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
  onOfferStatus,
  updatingSelection,
  canRecord,
  onResolveEligibility,
  onException,
  onCorrectSelection,
  onRefresh,
}) {
  const [activeSubTab, setActiveSubTab] = useState("eligible");
  const [searchFilter, setSearchFilter] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const filteredEligible = useMemo(
    () => filterByQuery(eligibleStudents.filter(s => activeSubTab === "ineligible" ? !s.isEligible : s.isEligible), searchFilter),
    [eligibleStudents, searchFilter, activeSubTab]
  );

  const filteredPlaced = useMemo(
    () => filterByQuery(placedStudents, searchFilter),
    [placedStudents, searchFilter]
  );

  const activeRows = activeSubTab !== "placed" ? filteredEligible : filteredPlaced;
  const totalPages = Math.max(1, Math.ceil(activeRows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pagedRows = activeRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const tabs = [
    { key: "eligible", label: "Eligible", count: eligibleStudents.filter(s => s.isEligible).length, icon: <Users className="w-4 h-4" /> },
    { key: "ineligible", label: "Ineligible", count: eligibleStudents.filter(s => !s.isEligible).length, icon: <Users className="w-4 h-4" /> },
    { key: "placed", label: "Official selections", count: placedStudents.length, icon: <Award className="w-4 h-4 text-emerald-600" /> },
  ];

  return (
    <section className="console-section p-4 space-y-4">
      <ConsoleFilterTabs label="Candidate roster views" items={tabs} value={activeSubTab} onChange={tab => { setActiveSubTab(tab); setCurrentPage(1); }} />
      {cohortLabel && <p className="text-xs text-gray-500">{cohortLabel}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <ConsoleSearch label="Search drive candidates" value={searchFilter} onChange={value => { setSearchFilter(value); setCurrentPage(1); }} placeholder="Search name, PRN or department…" />
          <ConsoleButton onClick={onRefresh} disabled={isLoading}>Refresh roster</ConsoleButton>
        </div>
        <span className="text-xs text-gray-500 tabular-nums">
          Showing {activeRows.length} records
        </span>
      </div>

      {activeSubTab !== "placed" ? (
        <div className="console-table-wrap">
          <table className="console-table">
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
                    No candidates match this tab and search.
                  </td>
                </tr>
              ) : (
                pagedRows.map((student) => {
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
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold font-sans border ${student.isEligible ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-amber-50 text-amber-900 border-amber-200"}`}>
                          {student.isExceptionApproved ? "TPO exception approved" : student.isEligible ? "Eligible" : "Ineligible"}
                        </span>

                        {!student.isEligible && <ul className="text-left font-sans font-normal mt-2">{student.reasons?.map((reason, idx) => <li key={`${idx}-${reason}`}>{reason}</li>)}</ul>}
                        {student.isActive === false ? (
                          <span className="block mt-2 text-xs font-sans font-normal text-gray-500">Inactive account</span>
                        ) : (
                          <>
                            {!student.isEligible && <button type="button" onClick={() => onResolveEligibility(student)} disabled={isLoading} className="underline mt-2 text-xs font-sans">Review eligibility</button>}
                            {student.isExceptionApproved && <ul className="text-left font-sans font-normal mt-2">{student.failedCriteria?.map((reason, idx) => <li key={`${idx}-${reason}`}>Waived: {reason}</li>)}</ul>}
                            {(!student.isEligible || student.isExceptionApproved) && <button type="button" onClick={() => onException(student)} disabled={isLoading} className="block underline mt-2 text-xs font-sans">{student.isExceptionApproved ? "Manage exception" : "Approve participation exception…"}</button>}
                          </>
                        )}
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
                <strong>Official records:</strong> Declined offers remain on record. Use Correct selection for an erroneous CTC/status or to void a mistaken entry. Participation exceptions do not permit a second official selection.
              </span>
            </div>
            <span className="font-mono text-[10px] font-bold bg-amber-200 text-amber-900 px-2 py-0.5 rounded">
              POLICY ACTIVE
            </span>
          </div>

          <div className="console-table-wrap">
            <table className="console-table">
              <thead>
                <tr className="bg-slate-50 text-gray-600 font-semibold border-b border-[#E5E7EB]">
                  <th className="py-2.5 px-3">PRN NUMBER</th>
                  <th className="py-2.5 px-3">CANDIDATE NAME</th>
                  <th className="py-2.5 px-3">DEPARTMENT</th>
                  <th className="py-2.5 px-3 text-right">CONFIRMED CTC</th>
                  <th className="py-2.5 px-3">SELECTION STATUS</th>
                  <th className="py-2.5 px-3 text-center">POLICY / ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB]">
                {isLoading ? <tr><td colSpan="6" className="py-8 text-center">Refreshing official selections…</td></tr> : filteredPlaced.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-10 text-center text-gray-500">
                      {placedStudents.length ? "No selections match your search." : "No selections recorded yet for this recruitment drive."}
                      <div className="mt-3">
                        <ConsoleButton
                          variant="primary"
                          onClick={onOpenBulkPrnModal}
                          disabled={!canRecord}
                        >
                          <ClipboardPaste className="w-3.5 h-3.5" />
                          <span>Record recruiter selections</span>
                        </ConsoleButton>
                      </div>
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((student) => {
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
                            {status.replaceAll("_", " ")}

                          </span>
                          {status === "SELECTED" && <select aria-label={`Offer status for ${prn}`} value="" disabled={Boolean(updatingSelection)} onChange={e => onOfferStatus(student, e.target.value)} className="console-select block mt-2"><option value="" disabled>Update offer…</option><option value="OFFER_ACCEPTED">Offer accepted</option><option value="OFFER_DECLINED">Offer declined</option></select>}
                        </td>
                        <td className="py-3 px-3 text-center font-mono">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded">
                            <Lock className="w-3 h-3 text-amber-800" />
                            OFFICIAL SELECTION RETAINED
                          </span>
                          <button type="button" onClick={() => onCorrectSelection(student)} disabled={isLoading || Boolean(updatingSelection)} className="block underline mt-2 text-xs font-sans mx-auto">Correct selection…</button>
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
      {activeRows.length > pageSize && (
        <Pagination
          currentPage={safePage}
          totalPages={totalPages}
          totalItems={activeRows.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
          recordLabel={activeSubTab === "placed" ? "selections" : "candidates"}
        />
      )}
    </section>
  );
}
