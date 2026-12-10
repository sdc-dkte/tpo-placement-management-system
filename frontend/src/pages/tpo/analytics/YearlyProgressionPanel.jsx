import React from "react";
import { TrendingUp } from "lucide-react";
import { formatLPA, formatPercent } from "./analyticsUtils";

export default function YearlyProgressionPanel({
  yearlyData,
  fromYear,
  toYear,
  isLoading,
  isEndpointPending,
}) {
  const rows = [...(yearlyData || [])].sort((a, b) =>
    String(b.academicYear || "").localeCompare(String(a.academicYear || ""))
  );

  // Chronological order for sparkline
  const chrono = [...rows].reverse();
  const hasAnyRecords = rows.some((r) => (r.totalStudents || 0) > 0 || (r.placedStudents || 0) > 0);

  return (
    <section className="bg-white border border-[#E5E7EB] rounded p-4 sm:p-5 flex flex-col">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E5E7EB]">
        <div>
          <h2 className="text-sm font-bold text-[#111827]">
            Multi-Year Progression
          </h2>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Year-over-year placement % &amp; CTC ({fromYear} → {toYear})
          </p>
        </div>

        {chrono.length >= 2 && hasAnyRecords && (
          <svg
            viewBox="0 0 96 28"
            className="w-24 h-7 shrink-0"
            aria-label="Placement percentage trend sparkline"
          >
            <polyline
              fill="none"
              stroke="#111827"
              strokeWidth="1.75"
              points={chrono
                .map((item, idx) => {
                  const x = (idx / (chrono.length - 1)) * 84 + 6;
                  const pct = Math.min(100, Math.max(0, Number(item.placementPercentage || 0)));
                  const y = 23 - (pct / 100) * 18;
                  return `${x},${y}`;
                })
                .join(" ")}
            />
            {chrono.map((item, idx) => {
              const x = (idx / (chrono.length - 1)) * 84 + 6;
              const pct = Math.min(100, Math.max(0, Number(item.placementPercentage || 0)));
              const y = 23 - (pct / 100) * 18;
              return (
                <circle
                  key={item.academicYear}
                  cx={x}
                  cy={y}
                  r="2.5"
                  fill={idx === chrono.length - 1 ? "#FECC00" : "#111827"}
                  stroke="#111827"
                  strokeWidth="1"
                />
              );
            })}
          </svg>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3 pt-4 animate-pulse">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-14 bg-slate-100 rounded" />
          ))}
        </div>
      ) : isEndpointPending ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
          <TrendingUp className="w-7 h-7 text-gray-300 mb-2" />
          <p className="text-xs font-semibold text-gray-700">
            Yearly progression API pending merge
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5 max-w-xs">
            Historical cohort comparisons load once <code className="font-mono">/analytics/yearly</code> (PR #30) is live.
          </p>
        </div>
      ) : rows.length === 0 || !hasAnyRecords ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
          <TrendingUp className="w-7 h-7 text-gray-300 mb-2" />
          <p className="text-xs font-semibold text-gray-700">
            No multi-year records found
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            No cohort data matched {fromYear} → {toYear}.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-gray-100 pt-1">
          {rows.map((yearRow, idx) => {
            const rate = Math.min(100, Math.max(0, Number(yearRow.placementPercentage || 0)));
            const isLatest = idx === 0;
            return (
              <div key={yearRow.academicYear} className="py-3 space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#111827] tabular-nums">
                      AY {yearRow.academicYear}
                    </div>
                    <div className="text-[11px] text-gray-500 tabular-nums">
                      {yearRow.placedStudents} / {yearRow.totalStudents} placed
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-bold text-[#111827] tabular-nums">
                      {formatPercent(rate)}
                    </div>
                    <div className="text-[11px] text-gray-500 tabular-nums">
                      Avg {formatLPA(yearRow.averagePackageLPA)} · Max {formatLPA(yearRow.highestPackageLPA)}
                    </div>
                  </div>
                </div>

                <div className="w-full h-1.5 bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className={`h-full rounded-sm ${isLatest ? "bg-[#FECC00]" : "bg-[#111827]"}`}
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
