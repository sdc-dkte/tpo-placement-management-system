import React from "react";
import { Briefcase } from "lucide-react";
import { formatLPA } from "./analyticsUtils";

export default function TopRecruitersTable({
  companies,
  isLoading,
  isEndpointPending,
}) {
  const rows = [...(companies || [])]
    .filter((c) => (c.totalDrives || 0) > 0 || (c.studentsSelected || 0) > 0)
    .sort((a, b) => {
      const selDiff = (b.studentsSelected || 0) - (a.studentsSelected || 0);
      if (selDiff !== 0) return selDiff;
      const accDiff = (b.offersAccepted || 0) - (a.offersAccepted || 0);
      if (accDiff !== 0) return accDiff;
      const driveDiff = (b.totalDrives || 0) - (a.totalDrives || 0);
      if (driveDiff !== 0) return driveDiff;
      return String(a.companyName || "").localeCompare(String(b.companyName || ""));
    });

  return (
    <section className="bg-white border border-[#E5E7EB] rounded p-4 sm:p-5 flex flex-col">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
        <div>
          <h2 className="text-sm font-bold text-[#111827]">
            Top Recruiting Partners
          </h2>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Drives, offer acceptance &amp; CTC
          </p>
        </div>
        <span className="text-[11px] font-semibold text-gray-600 bg-slate-50 border border-[#E5E7EB] rounded px-2 py-0.5 tabular-nums shrink-0">
          {rows.length} {rows.length === 1 ? "Recruiter" : "Recruiters"}
        </span>
      </div>

      {isLoading ? (
        <div className="space-y-2.5 pt-4 animate-pulse">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-8 bg-slate-100 rounded" />
          ))}
        </div>
      ) : isEndpointPending ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
          <Briefcase className="w-7 h-7 text-gray-300 mb-2" />
          <p className="text-xs font-semibold text-gray-700">
            Recruiter analytics API pending merge
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5 max-w-xs">
            Company conversion and CTC breakdown loads once <code className="font-mono">/analytics/companies</code> (PR #30) is live.
          </p>
        </div>
      ) : rows.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
          <Briefcase className="w-7 h-7 text-gray-300 mb-2" />
          <p className="text-xs font-semibold text-gray-700">
            No recruiting partner activity
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            No drives or candidate selections matched the selected filters.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto pt-2 -mx-1 px-1">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E7EB] text-[10px] font-bold uppercase tracking-wider text-gray-500">
                <th className="py-2 pr-3">Company</th>
                <th className="py-2 px-2 text-right">Drives</th>
                <th className="py-2 px-2 text-right">Selected</th>
                <th className="py-2 px-2 text-right">Accepted</th>
                <th className="py-2 px-2 text-right">Declined</th>
                <th className="py-2 px-2 text-right">Avg CTC</th>
                <th className="py-2 pl-2 text-right">Highest</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-xs">
              {rows.map((company) => (
                <tr key={company.companyId} className="hover:bg-slate-50/70">
                  <td className="py-2.5 pr-3 font-semibold text-[#111827] max-w-[180px] truncate" title={company.companyName}>
                    {company.companyName}
                  </td>
                  <td className="py-2.5 px-2 text-right text-gray-700 tabular-nums">
                    {company.totalDrives ?? 0}
                  </td>
                  <td className="py-2.5 px-2 text-right font-semibold text-[#111827] tabular-nums">
                    {company.studentsSelected ?? 0}
                  </td>
                  <td className="py-2.5 px-2 text-right text-emerald-700 font-medium tabular-nums">
                    {company.offersAccepted ?? 0}
                  </td>
                  <td className="py-2.5 px-2 text-right text-gray-500 tabular-nums">
                    {company.offersDeclined ?? 0}
                  </td>
                  <td className="py-2.5 px-2 text-right text-gray-800 tabular-nums whitespace-nowrap">
                    {formatLPA(company.averagePackageLPA)}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-semibold text-[#111827] tabular-nums whitespace-nowrap">
                    {formatLPA(company.highestPackageLPA)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
