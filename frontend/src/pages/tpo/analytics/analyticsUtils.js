/**
 * Format an academic year string from its starting calendar year (e.g. 2025 -> "2025-26").
 */
export function formatAcademicYear(startYear) {
  return `${startYear}-${String((startYear + 1) % 100).padStart(2, "0")}`;
}

/**
 * Compute the current academic starting year (July–June cycle, matching backend).
 */
export function getCurrentAcademicStartYear(date = new Date()) {
  const year = date.getUTCFullYear();
  return date.getUTCMonth() >= 6 ? year : year - 1;
}

const currentStartYear = getCurrentAcademicStartYear();

export const DEFAULT_FILTERS = {
  academicYear: formatAcademicYear(currentStartYear),
  departmentId: "",
  companyId: "",
  fromYear: formatAcademicYear(currentStartYear - 2),
  toYear: formatAcademicYear(currentStartYear),
};

export const ACADEMIC_YEAR_OPTIONS = Array.from({ length: 6 }, (_, idx) =>
  formatAcademicYear(currentStartYear - 4 + idx)
);

/**
 * Format CTC strictly in DKTE monetary format: ₹XX.XX LPA (no package tier labels).
 * Returns "—" when missing, non-numeric, or <= 0.
 */
export function formatLPA(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  const num = Number(value);
  if (num <= 0) {
    return "—";
  }
  return `₹${num.toFixed(2)} LPA`;
}

/**
 * Format placement percentage consistently.
 */
export function formatPercent(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  return `${Number(value).toFixed(1)}%`;
}

/**
 * Extract the most specific backend error message (handles nested { error: { message } }).
 */
export function extractApiErrorMessage(err, fallback = "Request failed.") {
  return (
    err?.data?.error?.message ||
    err?.data?.message ||
    err?.message ||
    fallback
  );
}

/**
 * Validate YYYY-YY academic year string (e.g. 2025-26).
 */
export function isValidAcademicYear(value) {
  if (typeof value !== "string") return false;
  const match = /^(\d{4})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const start = Number(match[1]);
  const end = Number(match[2]);
  return start >= 1900 && start <= 2099 && end === (start + 1) % 100;
}

/**
 * Validate fromYear -> toYear range (max 10 academic years, matching backend).
 */
export function validateYearRange(fromYear, toYear) {
  if (!isValidAcademicYear(fromYear) || !isValidAcademicYear(toYear)) {
    return "Both From Year and To Year must follow YYYY-YY format (e.g. 2023-24).";
  }
  const fromStart = Number(fromYear.slice(0, 4));
  const toStart = Number(toYear.slice(0, 4));
  if (fromStart > toStart) {
    return "From Year cannot be later than To Year.";
  }
  if (toStart - fromStart + 1 > 10) {
    return "Year range cannot exceed 10 academic years.";
  }
  return null;
}
