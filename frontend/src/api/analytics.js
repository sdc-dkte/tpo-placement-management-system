import { apiClient } from "./client";

/**
 * Helper to build URL query string omitting undefined, null, or empty values.
 */
function buildQueryString(params = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== "") {
      query.append(key, String(value).trim());
    }
  });
  const str = query.toString();
  return str ? `?${str}` : "";
}

// ── DASHBOARD & REFERENCE ENDPOINTS ───────────────────────────────────────────

/**
 * Fetch college-wide dashboard KPIs + all 8 department summaries.
 * GET /api/v1/dashboard/overview
 */
export async function getDashboardOverviewApi() {
  return apiClient("/dashboard/overview");
}

/**
 * Fetch department-filtered dashboard KPIs (does not accept academicYear).
 * GET /api/v1/dashboard/departments/:departmentId
 */
export async function getDashboardDepartmentOverviewApi(departmentId) {
  return apiClient(`/dashboard/departments/${departmentId}`);
}

/**
 * Fetch departments list for filter dropdown.
 * Note: backend returns { data, pagination } with no `success` key.
 * GET /api/v1/departments
 */
export async function getAnalyticsDepartmentsListApi(params = {}) {
  const qs = buildQueryString({ limit: 50, ...params });
  return apiClient(`/departments${qs}`);
}

/**
 * Fetch active companies list for Company filter dropdown.
 * GET /api/v1/companies?limit=100&isActive=true
 */
export async function getAnalyticsCompaniesListApi(params = {}) {
  const qs = buildQueryString({ limit: 100, isActive: true, ...params });
  return apiClient(`/companies${qs}`);
}

// ── ANALYTICS MODULE ENDPOINTS (/analytics/*) ─────────────────────────────────

/**
 * Fetch overall placement analytics for a single academic year.
 * Only `academicYear` is supported by this endpoint.
 * GET /api/v1/analytics/overview
 */
export async function getAnalyticsOverviewApi({ academicYear } = {}) {
  const qs = buildQueryString({ academicYear });
  return apiClient(`/analytics/overview${qs}`);
}

/**
 * Fetch department-wise placement analytics for an academic year (optionally filtered by departmentId).
 * Returns array in `res.data` (no `departmentCode` field).
 * GET /api/v1/analytics/departments
 */
export async function getAnalyticsDepartmentsApi({ academicYear, departmentId } = {}) {
  const qs = buildQueryString({ academicYear, departmentId });
  return apiClient(`/analytics/departments${qs}`);
}

/**
 * Fetch monthly placement momentum.
 * Note: Do NOT send `academicYear` and `year` together.
 * GET /api/v1/analytics/monthly
 */
export async function getAnalyticsMonthlyApi({
  academicYear,
  departmentId,
  companyId,
} = {}) {
  const qs = buildQueryString({ academicYear, departmentId, companyId });
  return apiClient(`/analytics/monthly${qs}`);
}

/**
 * Fetch company-wise recruiting stats (filterable by academicYear, companyId, departmentId).
 * GET /api/v1/analytics/companies
 */
export async function getAnalyticsCompaniesApi({
  academicYear,
  companyId,
  departmentId,
} = {}) {
  const qs = buildQueryString({ academicYear, companyId, departmentId });
  return apiClient(`/analytics/companies${qs}`);
}

/**
 * Fetch year-over-year placement & CTC progression.
 * Both `fromYear` and `toYear` are required in YYYY-YY format.
 * GET /api/v1/analytics/yearly
 */
export async function getAnalyticsYearlyApi({
  fromYear,
  toYear,
  departmentId,
} = {}) {
  const qs = buildQueryString({ fromYear, toYear, departmentId });
  return apiClient(`/analytics/yearly${qs}`);
}
