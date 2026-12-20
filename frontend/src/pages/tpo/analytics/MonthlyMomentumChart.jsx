import React, { useState } from "react";
import { BarChart3 } from "lucide-react";
import { formatLPA } from "./analyticsUtils";

const SHORT_MONTHS = {
  January: "Jan",
  February: "Feb",
  March: "Mar",
  April: "Apr",
  May: "May",
  June: "Jun",
  July: "Jul",
  August: "Aug",
  September: "Sep",
  October: "Oct",
  November: "Nov",
  December: "Dec",
};

export default function MonthlyMomentumChart({
  monthlyData,
  isLoading,
}) {
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const [pinnedIndex, setPinnedIndex] = useState(null);

  const rows = Array.isArray(monthlyData) ? monthlyData : [];
  const hasAnyValues = rows.some(
    (item) =>
      (item.studentsSelected || 0) > 0 ||
      (item.offersAccepted || 0) > 0
  );
  const totalDrivesCount = rows.reduce(
    (sum, item) => sum + (item.totalDrives || 0),
    0
  );

  const maxMetric = Math.max(
    1,
    ...rows.map((item) => Math.max(item.studentsSelected || 0, item.offersAccepted || 0))
  );

  // Compute clean integer Y-axis ceiling (4 grid steps)
  const step = Math.max(1, Math.ceil(maxMetric / 4));
  const yCeiling = step * 4;
  const yTicks = [0, step, step * 2, step * 3, yCeiling];

  const chartWidth = 560;
  const chartHeight = 220;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 30;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;

  const groupWidth = rows.length > 0 ? plotWidth / rows.length : plotWidth;
  const barWidth = Math.min(12, Math.max(6, (groupWidth - 8) / 2));

  const activeIndex = hoveredIndex !== null ? hoveredIndex : pinnedIndex;
  const activeRow = activeIndex !== null ? rows[activeIndex] ?? null : null;

  return (
    <section className="bg-white border border-[#E5E7EB] rounded p-4 sm:p-5 flex flex-col">
      <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E5E7EB] flex-wrap">
        <div>
          <h2 className="text-sm font-bold text-[#111827]">
            Monthly Recruitment Momentum
          </h2>
          <p className="text-[11px] text-gray-500 mt-0.5">
            Selected vs Offers Accepted by month
          </p>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-medium text-gray-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#111827] inline-block" />
            <span>Selected</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#FECC00] inline-block" />
            <span>Accepted</span>
          </span>
        </div>
      </div>

      {isLoading ? (
        <div className="pt-6 space-y-3 animate-pulse">
          <div className="h-44 bg-slate-100 rounded" />
          <div className="h-3 w-48 bg-slate-100 rounded mx-auto" />
        </div>
      ) : rows.length === 0 || !hasAnyValues ? (
        <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
          <BarChart3 className="w-7 h-7 text-gray-300 mb-2" />
          <p className="text-xs font-semibold text-gray-700">
            No monthly selection activity
          </p>
          <p className="text-[11px] text-gray-500 mt-0.5">
            {totalDrivesCount > 0
              ? `${totalDrivesCount} drive${totalDrivesCount === 1 ? "" : "s"} recorded, with zero selections or accepted offers for the selected filters.`
              : "Zero selections or accepted offers recorded for the selected filters."}
          </p>
        </div>
      ) : (
        <div className="pt-3 flex-1 flex flex-col justify-between">
          <div className="w-full overflow-x-auto">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full h-56 min-w-[420px] select-none"
              role="img"
              aria-label="Monthly recruitment momentum bar chart comparing students selected and offers accepted"
            >
              {/* Horizontal gridlines & Y labels */}
              {yTicks.map((tick) => {
                const y = padTop + plotHeight - (tick / yCeiling) * plotHeight;
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartWidth - padRight}
                      y2={y}
                      stroke="#E5E7EB"
                      strokeDasharray={tick === 0 ? undefined : "3 3"}
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 6}
                      y={y + 3}
                      textAnchor="end"
                      className="fill-gray-400 text-[10px]"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Grouped Bars */}
              {rows.map((item, idx) => {
                const centerX = padLeft + idx * groupWidth + groupWidth / 2;
                const selectedVal = item.studentsSelected || 0;
                const acceptedVal = item.offersAccepted || 0;

                const selectedH = (selectedVal / yCeiling) * plotHeight;
                const acceptedH = (acceptedVal / yCeiling) * plotHeight;

                const selectedY = padTop + plotHeight - selectedH;
                const acceptedY = padTop + plotHeight - acceptedH;

                const shortMonth = SHORT_MONTHS[item.month] || String(item.month || "").slice(0, 3);
                const isPinned = pinnedIndex === idx;
                const isHighlighted = hoveredIndex === idx || isPinned;

                const togglePin = () => {
                  if (pinnedIndex === idx) {
                    setPinnedIndex(null);
                    setHoveredIndex((h) => (h === idx ? null : h));
                  } else {
                    setPinnedIndex(idx);
                  }
                };

                return (
                  <g
                    key={item.month || idx}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isPinned}
                    aria-label={`${item.month}: ${selectedVal} selected, ${acceptedVal} offers accepted`}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex((prev) => (prev === idx ? null : prev))}
                    onFocus={() => setHoveredIndex(idx)}
                    onBlur={() => setHoveredIndex((prev) => (prev === idx ? null : prev))}
                    onClick={togglePin}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        togglePin();
                      }
                    }}
                    className="cursor-pointer focus:outline-none"
                  >
                    {/* Hover / focus / pinned column highlight */}
                    <rect
                      x={padLeft + idx * groupWidth + 2}
                      y={padTop}
                      width={Math.max(10, groupWidth - 4)}
                      height={plotHeight}
                      fill={isPinned ? "#FEF9C3" : isHighlighted ? "#F1F5F9" : "transparent"}
                    />

                    {/* Selected bar */}
                    <rect
                      x={centerX - barWidth - 1}
                      y={selectedY}
                      width={barWidth}
                      height={selectedH}
                      rx="1.5"
                      fill="#111827"
                    >
                      <title>{`${item.month}: ${selectedVal} Selected`}</title>
                    </rect>

                    {/* Accepted bar */}
                    <rect
                      x={centerX + 1}
                      y={acceptedY}
                      width={barWidth}
                      height={acceptedH}
                      rx="1.5"
                      fill="#FECC00"
                    >
                      <title>{`${item.month}: ${acceptedVal} Offers Accepted`}</title>
                    </rect>

                    {/* Month label */}
                    <text
                      x={centerX}
                      y={chartHeight - 10}
                      textAnchor="middle"
                      className={`text-[10px] ${
                        isHighlighted ? "fill-[#111827] font-semibold" : "fill-gray-500"
                      }`}
                    >
                      {shortMonth}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Interactive readout footer */}
          <div className="mt-2 pt-2 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500 min-h-[24px] flex-wrap gap-2">
            {activeRow ? (
              <>
                <span className="font-semibold text-[#111827]">
                  {activeRow.month}
                  {pinnedIndex === activeIndex && hoveredIndex === null ? " (Pinned)" : ""}
                </span>
                <span className="tabular-nums">
                  Drives: <strong className="text-[#111827]">{activeRow.totalDrives}</strong> ·
                  Selected: <strong className="text-[#111827]">{activeRow.studentsSelected}</strong> ·
                  Accepted: <strong className="text-[#111827]">{activeRow.offersAccepted}</strong> ·
                  Avg: <strong className="text-[#111827]">{formatLPA(activeRow.averagePackageLPA)}</strong>
                </span>
              </>
            ) : (
              <span>Hover, focus, or click any month bar group to inspect drive and offer details.</span>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
