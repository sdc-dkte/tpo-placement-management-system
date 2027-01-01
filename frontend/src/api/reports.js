
import { apiClient, checkSession } from "./client";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api/v1";

/**
 * Validate academic batch format.
 *
 * Expected format: YYYY-YY
 * Example: 2026-27
 */
function isValidBatch(batch) {
  if (!batch || batch === "ALL") {
    return true;
  }

  if (!/^\d{4}-\d{2}$/.test(batch)) {
    return false;
  }

  const [startYear, endYear] = batch.split("-").map(Number);

  return endYear === (startYear + 1) % 100;
}

/**
 * Validate report parameters before making API requests.
 */
function validateReportParams(params = {}) {
  if (!isValidBatch(params.batch)) {
    throw new Error(
      "Invalid academic batch. Please select a batch in YYYY-YY format, such as 2026-27."
    );
  }
}

/**
 * Build query parameters shared by reports and exports.
 */
function buildReportQuery(params = {}) {
  validateReportParams(params);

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

  return query;
}

/**
 * Fetch all departments for the report filter.
 */
export async function getDepartmentsApi() {
  return apiClient("/departments?limit=100");
}

/**
 * Fetch companies for the report filter.
 */
export async function getCompaniesApi() {
  return apiClient("/companies?limit=100&isActive=true");
}

/**
 * Fetch filtered and paginated placement reports.
 */
export async function getReportsApi(params = {}) {
  const query = buildReportQuery(params);

  query.append("page", params.page ?? 1);
  query.append("limit", params.limit ?? 10);

  return apiClient(`/reports?${query.toString()}`);
}

/**
 * Download a report in PDF or Excel format.
 */
async function downloadReportApi(format, params = {}) {
  if (!["pdf", "excel"].includes(format)) {
    throw new Error("Unsupported report format.");
  }

  const query = buildReportQuery(params);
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

  checkSession(response);

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);

    const error = new Error(
      errorData?.error?.message ||
        errorData?.message ||
        `Report download failed (${response.status})`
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
      try {
        fileName = decodeURIComponent(encodedFileName[1]);
      } catch {
        fileName = regularFileName?.[1] || fileName;
      }
    } else if (regularFileName?.[1]) {
      fileName = regularFileName[1];
    }
  }

  const fileUrl = URL.createObjectURL(blob);
  const downloadLink = document.createElement("a");

  try {
    downloadLink.href = fileUrl;
    downloadLink.download = fileName;

    document.body.appendChild(downloadLink);
    downloadLink.click();
  } finally {
    downloadLink.remove();

    // Delay revocation so larger PDF/Excel downloads finish reading the blob URL.
    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 10000);
  }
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
