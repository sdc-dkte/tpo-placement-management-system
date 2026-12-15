import React from "react";
import { Building2 } from "lucide-react";
import { formatLPA, formatPercent } from "./analyticsUtils";

export default function BranchMatrixPanel({
  branches,
  academicYear,
  selectedDepartmentId,
  isFallback = false,
  isLoading,
}) {
  const sortedBranches = [...(branches || [])].sort((a, b) => {
    const diff = (b.placementPercentage || 0) - (a.placementPercentage || 0);
    if (diff !== 0) return diff;
    const placedDiff = (b.placedStudents || 0) - (a.placedStudents || 0);
    if (placedDiff !== 0) return placedDiff;
    return String(a.departmentName || "").localeCompare(String(b.departmentName || ""));
  });

  return (
    <section className="bg-white border border-[#E5E7EB] rounded p-4 sm:p-5 flex flex-col">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
        <div>
          <h2 className="text-sm font-bold text-[#111827]">
            All-Branch Placement Performance
          </h2>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {sortedBranches.length > 0
              ? `All ${sortedBranches.length} departments ranked by placement %`
              : "Department-wise placement breakdown"}
          </p>
        </div>
        <span className="text-[11px] font-semibold text-gray-600 bg-slate-50 border border-[#E5E7EB] rounded px-2 py-0.5 tabular-nums shrink-0">
          {isFallback ? "All-Time (Live)" : `AY ${academicYear}`}
        </span>
      </div>

      {isLoading ? (
        <div className="space-y-3 pt-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="space-y-1.5 animate-pulse">
              <div className="flex justify-between">
                <div className="h-3 w-44 bg-slate-200 rounded" />
                <div className="h-3 w-28 bg-slate-100 rounded" />
              </div>
              <div className="h-2 w-full bg-slate-100 rounded" />
            </div>
          ))}
        </div>
      ) : sortedBranches.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
          <Building2 className="w-7 h-7 text-gray-300 mb-2" />
          <p className="text-xs font-semibold text-gray-700">
            No branch metrics available
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            No department placement records matched the selected filters.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100 pt-1">
          {sortedBranches.map((dept) => {
            const rate = Math.min(100, Math.max(0, Number(dept.placementPercentage || 0)));
            const isSelected =
              selectedDepartmentId && String(dept.departmentId) === String(selectedDepartmentId);
            const label = dept.departmentCode
              ? `${dept.departmentCode} — ${dept.departmentName}`
              : dept.departmentName;

            return (
              <div
                key={dept.departmentId}
                className={`py-2.5 ${isSelected ? "bg-amber-50/40 -mx-2 px-2 rounded" : ""}`}
              >
                <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                  <span
                    className={`font-semibold truncate ${
                      isSelected ? "text-[#111827]" : "text-gray-800"
                    }`}
                    title={label}
                  >
                    {label}
                  </span>
                  <span className="text-[11px] text-gray-600 whitespace-nowrap tabular-nums shrink-0">
                    <strong className="text-[#111827]">
                      {dept.placedStudents}/{dept.totalStudents}
                    </strong>{" "}
                    ({formatPercent(rate)}) · Avg {formatLPA(dept.averagePackageLPA)}
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className={`h-full rounded-sm transition-all duration-300 ${
                      isSelected ? "bg-[#FECC00]" : "bg-[#111827]"
                    }`}
                    style={{ width: `${rate}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
