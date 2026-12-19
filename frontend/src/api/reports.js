
import { apiClient } from "./client";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api/v1";

/**
 * Fetch all departments for the report filter.
 * The backend expects the department name in report filters.
 */
export async function getDepartmentsApi() {
  return apiClient("/departments?limit=100");
}

/**
 * Fetch companies for the report filter.
 */
export async function getCompaniesApi() {
  return apiClient("/companies?limit=100");
}

/**
 * Fetch filtered and paginated placement reports.
 *
 * Supported parameters:
 * search, department, batch, company,
 * placementStatus, page, limit
 */
export async function getReportsApi(params = {}) {
  const query = new URLSearchParams();

  if (params.search?.trim()) {
    query.append("search", params.search.trim());
  }

  if (params.department && params.department !== "ALL") {
    query.append("department", params.department);
  }

  if (params.batch && params.batch !== "ALL") {
    query.append("batch", params.batch);
  }

  if (params.company && params.company !== "ALL") {
    query.append("company", params.company);
  }

  if (
    params.placementStatus &&
    params.placementStatus !== "ALL"
  ) {
    query.append("placementStatus", params.placementStatus);
  }

  query.append("page", params.page ?? 1);
  query.append("limit", params.limit ?? 10);

  return apiClient(`/reports?${query.toString()}`);
}

/**
 * Download a report in PDF or Excel format.
 *
 * Uses fetch directly because the response is a binary file,
 * not JSON. Includes the user's authentication token.
 */
async function downloadReportApi(format, params = {}) {
  const query = new URLSearchParams();

  if (params.search?.trim()) {
    query.append("search", params.search.trim());
  }

  if (params.department && params.department !== "ALL") {
    query.append("department", params.department);
  }

  if (params.batch && params.batch !== "ALL") {
    query.append("batch", params.batch);
  }

  if (params.company && params.company !== "ALL") {
    query.append("company", params.company);
  }

  if (
    params.placementStatus &&
    params.placementStatus !== "ALL"
  ) {
    query.append("placementStatus", params.placementStatus);
  }

  const token = localStorage.getItem("tpo_auth_token");

  const response = await fetch(
    `${API_BASE}/reports/export/${format}?${query.toString()}`,
    {
      method: "GET",
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);

    const error = new Error(
      errorData?.message || `Report download failed (${response.status})`
    );

    error.status = response.status;
    error.data = errorData;

    throw error;
  }

  const blob = await response.blob();

  const contentDisposition = response.headers.get("content-disposition");
  let fileName = `placement-report.${format === "pdf" ? "pdf" : "xlsx"}`;

  if (contentDisposition) {
    const encodedFileName = contentDisposition.match(
      /filename\*=UTF-8''([^;]+)/i
    );

    const regularFileName = contentDisposition.match(
      /filename="?([^";]+)"?/i
    );

    if (encodedFileName?.[1]) {
      fileName = decodeURIComponent(encodedFileName[1]);
    } else if (regularFileName?.[1]) {
      fileName = regularFileName[1];
    }
  }

  const fileUrl = URL.createObjectURL(blob);
  const downloadLink = document.createElement("a");

  downloadLink.href = fileUrl;
  downloadLink.download = fileName;

  document.body.appendChild(downloadLink);
  downloadLink.click();
  downloadLink.remove();

  URL.revokeObjectURL(fileUrl);
}

/**
 * Download placement report as PDF.
 */
export async function downloadReportPdfApi(params = {}) {
  return downloadReportApi("pdf", params);
}

/**
 * Download placement report as Excel.
 */
export async function downloadReportExcelApi(params = {}) {
  return downloadReportApi("excel", params);
}
