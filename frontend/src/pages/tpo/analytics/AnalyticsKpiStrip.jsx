import React from "react";
import { formatLPA, formatPercent } from "./analyticsUtils";

function KpiCardSkeleton() {
  return (
    <div className="bg-white border border-[#E5E7EB] rounded p-4 animate-pulse">
      <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
      <div className="h-7 w-28 bg-slate-200 rounded mb-2" />
      <div className="h-3 max-w-full w-36 bg-slate-100 rounded" />
    </div>
  );
}

export default function AnalyticsKpiStrip({ kpis, isLoading }) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {Array.from({ length: 5 }).map((_, idx) => (
          <KpiCardSkeleton key={idx} />
        ))}
      </div>
    );
  }

  const hasCohortCounts =
    kpis?.totalStudents !== null && kpis?.totalStudents !== undefined;
  const placed = hasCohortCounts ? (kpis.placedStudents ?? 0) : null;
  const total = hasCohortCounts ? kpis.totalStudents : null;
  const notPlaced = hasCohortCounts
    ? (kpis.notPlacedStudents ?? Math.max(total - placed, 0))
    : null;
  const placementRate = total === 0 ? null : kpis?.placementPercentage ?? null;

  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
      {/* 1. Placement Rate */}
      <div className="bg-white border border-[#E5E7EB] rounded p-3 sm:p-4 min-w-0 flex flex-col justify-between">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            Placement Rate
          </span>
          <span className="shrink-0 whitespace-nowrap text-[11px] font-semibold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 tabular-nums">
            {hasCohortCounts
              ? `${placed.toLocaleString()} / ${total.toLocaleString()}`
              : "— / —"}
          </span>
        </div>
        <div className="text-xl sm:text-2xl font-bold text-[#111827] tracking-tight mt-2 tabular-nums">
          {formatPercent(placementRate)}
        </div>
        <div className="text-[11px] text-gray-500 mt-1 tabular-nums">
          {hasCohortCounts
            ? `${notPlaced.toLocaleString()} not yet placed`
            : "Cohort metrics unavailable"}
        </div>
      </div>

      {/* 2. Average CTC */}
      <div className="bg-white border border-[#E5E7EB] rounded p-3 sm:p-4 min-w-0 flex flex-col justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
          Average CTC
        </span>
        <div className="text-xl sm:text-2xl font-bold text-[#111827] tracking-tight mt-2 tabular-nums">
          {formatLPA(kpis?.averagePackageLPA)}
        </div>
        <div className="text-[11px] text-gray-500 mt-1 truncate">
          {kpis?.averageSubtext || "Confirmed & selected offers"}
        </div>
      </div>

      {/* 3. Highest CTC */}
      <div className="bg-white border border-[#E5E7EB] rounded p-3 sm:p-4 min-w-0 flex flex-col justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
          Highest CTC
        </span>
        <div className="text-xl sm:text-2xl font-bold text-[#111827] tracking-tight mt-2 tabular-nums">
          {formatLPA(kpis?.highestPackageLPA)}
        </div>
        <div className="text-[11px] text-gray-500 mt-1 truncate">
          {kpis?.highestSubtext || "Peak recorded offer"}
        </div>
      </div>

      {/* 4. Participating Companies / Recruiters */}
      <div className="bg-white border border-[#E5E7EB] rounded p-3 sm:p-4 min-w-0 flex flex-col justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
          {kpis?.isFilteredRecruiters ? "Recruiters (Filtered)" : "Participating Companies"}
        </span>
        <div className="text-xl sm:text-2xl font-bold text-[#111827] tracking-tight mt-2 tabular-nums">
          {kpis?.participatingCompanies !== null && kpis?.participatingCompanies !== undefined
            ? kpis.participatingCompanies.toLocaleString()
            : "—"}
        </div>
        <div className="text-[11px] text-gray-500 mt-1 truncate">
          {kpis?.recruitersSubtext || "Across selected scope"}
        </div>
      </div>

      {/* 5. Active Drives */}
      <div className="bg-white border border-[#E5E7EB] rounded p-3 sm:p-4 min-w-0 flex flex-col justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
          {kpis?.drivesLabel || "Active Drives"}
        </span>
        <div className="text-xl sm:text-2xl font-bold text-[#111827] tracking-tight mt-2 tabular-nums">
          {kpis?.drivesCount !== null && kpis?.drivesCount !== undefined
            ? kpis.drivesCount.toLocaleString()
            : "—"}
        </div>
        <div className="text-[11px] text-gray-500 mt-1 truncate tabular-nums">
          {kpis?.drivesSubtext || "Placement drive schedule"}
        </div>
      </div>
    </div>
  );
}
