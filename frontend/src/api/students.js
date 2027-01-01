import { apiClient, checkSession } from "./client";

const API_BASE = import.meta.env.VITE_API_BASE_URL || "/api/v1";

/**
 * Fetch paginated, filtered, and searched students for TPO roster.
 * Supported query params:
 * - page (default 1)
 * - limit (default 20, max 100)
 * - search (searches PRN, user.name, user.email)
 * - departmentId (number)
 * - graduationYear (number)
 * - minCGPA (number)
 * - maxBacklogs (number)
 * - sortOrder ('asc' | 'desc')
 */
export async function getStudentsApi(params = {}) {
  const query = new URLSearchParams();

  if (params.page) query.append("page", params.page);
  if (params.limit) query.append("limit", params.limit);
  if (params.search && params.search.trim()) query.append("search", params.search.trim());
  if (params.departmentId) query.append("departmentId", params.departmentId);
  if (params.graduationYear) query.append("graduationYear", params.graduationYear);
  if (params.minCGPA !== undefined && params.minCGPA !== "ALL") {
    query.append("minCGPA", params.minCGPA);
  }
  if (params.maxBacklogs !== undefined) {
    query.append("maxBacklogs", params.maxBacklogs);
  }
  if (params.minBacklogs !== undefined) {
    query.append("minBacklogs", params.minBacklogs);
  }
  if (params.status && params.status !== "ALL") {
    query.append("status", params.status);
  }
  if (params.isActive !== undefined && params.isActive !== "ALL") {
    query.append("isActive", String(params.isActive));
  }
  if (params.sortBy) query.append("sortBy", params.sortBy);
  if (params.sortOrder) query.append("sortOrder", params.sortOrder);

  const queryString = query.toString();
  const endpoint = queryString ? `/students?${queryString}` : "/students";

  return apiClient(endpoint);
}

/**
 * Fetch detailed student record for candidate dossier.
 */
export async function getStudentByIdApi(studentId) {
  return apiClient(`/students/${studentId}`);
}

/**
 * Fetch list of departments with student counts.
 */
export async function getDepartmentsApi(params = {}) {
  const query = new URLSearchParams({ limit: "50", ...params });
  return apiClient(`/departments?${query.toString()}`);
}

/**
 * Fetch dashboard overview statistics for the top KPI metric bar.
 */
export async function getDashboardOverviewApi() {
  return apiClient("/dashboard/overview");
}

async function postStudentBatchCsv(endpoint, file) {
  const formData = new FormData();
  formData.append("file", file);

  const token = localStorage.getItem("tpo_auth_token");
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({
    success: false,
    message: "Invalid response from server.",
  }));

  checkSession(response);

  if (!response.ok) {
    const error = new Error(
      data.message || `Upload failed with status ${response.status}`
    );
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}


/**
 * Dry-run validate student CSV batch file without committing database writes.
 */
export async function validateStudentBatchCsvApi(file) {
  return postStudentBatchCsv("/import/students/validate", file);
}

/**
 * Upload student CSV batch file.
 */
export async function uploadStudentBatchCsvApi(file) {
  return postStudentBatchCsv("/import/students", file);
}

/**
 * Create a new student record manually (without CSV).
 */
export async function createStudentApi(studentData) {
  return apiClient("/students", {
    method: "POST",
    body: studentData,
  });
}

/**
 * Update an existing student's academic and profile details.
 * Matches backend: PATCH /api/v1/students/:studentId
 */
export async function updateStudentApi(studentId, updateData) {
  const allowedFields = [
    "name",
    "email",
    "PRN",
    "departmentId",
    "graduationYear",
    "academicPathway",
    "CGPA",
    "tenthPercentage",
    "twelfthPercentage",
    "diplomaPercentage",
    "activeBacklogs",
  ];

  const payload = {};
  for (const field of allowedFields) {
    if (updateData[field] !== undefined) {
      payload[field] = updateData[field];
    }
  }

  return apiClient(`/students/${studentId}`, {
    method: "PATCH",
    body: payload,
  });
}

/**
 * Update a student's account active status (Deactivate / Reactivate).
 * Matches backend: PATCH /api/v1/students/:id/status
 */
export async function updateStudentStatusApi(studentId, isActive = false) {
  return apiClient(`/students/${studentId}/status`, {
    method: "PATCH",
    body: { isActive },
  });
}

/**
 * Remove/Deactivate student from placement roster.
 */
export async function deleteStudentApi(studentId) {
  return updateStudentStatusApi(studentId, false);
}

/**
 * Bulk remove/deactivate candidates from placement roster.
 */
export async function bulkDeleteStudentsApi(studentIds = []) {
  return Promise.all(studentIds.map((id) => updateStudentStatusApi(id, false)));
}

/**
 * Fetch verified documents uploaded by or for a student.
 * Matches backend: GET /api/v1/students/:studentId/documents
 */
export async function getStudentDocumentsApi(studentId) {
  return apiClient(`/students/${studentId}/documents`);
}

async function openOrDownloadDocument(documentId, fileName, mode = "download") {
  const token = localStorage.getItem("tpo_auth_token");

  const response = await fetch(
    `${API_BASE}/documents/${documentId}/download`,
    {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    }
  );

  checkSession(response);

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(
      errorData?.message ||
        `Failed to ${mode === "view" ? "open" : "download"} document (${response.status})`
    );
  }

  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const data = await response.json().catch(() => null);
    if (!data?.downloadUrl) {
      throw new Error(data?.message || "Document download URL was not provided.");
    }
    if (mode === "view") {
      window.open(data.downloadUrl, "_blank", "noopener,noreferrer");
      return;
    }
    const a = document.createElement("a");
    a.href = data.downloadUrl;
    a.download = fileName || `document-${documentId}`;
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return;
  }

  const blob = await response.blob();
  const blobUrl = URL.createObjectURL(
    mode === "view" ? new Blob([blob], { type: contentType || "application/pdf" }) : blob
  );

  if (mode === "view") {
    window.open(blobUrl, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(blobUrl), 60000);
    return;
  }

  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = fileName || `document-${documentId}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
}

/**
 * Download a verified candidate document with authentication.
 * Matches backend: GET /api/v1/documents/:documentId/download
 */
export async function downloadStudentDocumentApi(documentId, fileName) {
  return openOrDownloadDocument(documentId, fileName, "download");
}

/**
 * View a student document in a new browser tab with authentication.
 * Matches backend: GET /api/v1/documents/:documentId/download
 */

export async function viewStudentDocumentApi(documentId) {
  return openOrDownloadDocument(documentId, undefined, "view");
}
/**
 * Fetch the authenticated student's own profile.
 */
export async function getMyStudentProfileApi() {
  return apiClient("/students/me");
}

/**
 * Fetch placement drives and backend-calculated eligibility
 * for the authenticated student.
 */
export async function getMyPlacementDrivesApi() {
  return apiClient("/students/me/drives");
}

/**
 * Fetch documents uploaded by the authenticated student.
 * Backend: GET /api/v1/documents/student
 */
export async function getMyDocumentsApi() {
  return apiClient("/documents/student");
}

/**
 * Delete a document uploaded by the authenticated student.
 * Backend: DELETE /api/v1/documents/student/:id
 */
export async function deleteMyDocumentApi(documentId) {
  return apiClient(`/documents/student/${documentId}`, {
    method: "DELETE",
  });
}

const SUPPORTED_DOCUMENT_TYPES = new Set([
  "RESUME",
  "TRANSCRIPT",
  "CERTIFICATE",
  "OTHER",
]);

function isAllowedDocumentFile(file, documentType) {
  const name = (file.name || "").toLowerCase();
  const isPdf = file.type === "application/pdf" || name.endsWith(".pdf");
  if (documentType === "RESUME") {
    return isPdf;
  }
  const isImage =
    file.type === "image/jpeg" ||
    file.type === "image/png" ||
    name.endsWith(".jpg") ||
    name.endsWith(".jpeg") ||
    name.endsWith(".png");
  return isPdf || isImage;
}

/**
 * Upload a document for the authenticated student.
 * Backend: POST /api/v1/documents/student
 * Fields: file, documentType (RESUME, TRANSCRIPT, CERTIFICATE, OTHER)
 * Allowed: PDF (or JPG/PNG for non-resume), maximum 5 MB.
 */
export async function uploadMyDocumentApi(file, documentType = "RESUME") {
  const normalizedType = String(documentType || "RESUME").trim().toUpperCase();

  if (!SUPPORTED_DOCUMENT_TYPES.has(normalizedType)) {
    throw new Error("Unsupported document type.");
  }

  if (!file) {
    throw new Error("Please select a file to upload.");
  }

  if (!isAllowedDocumentFile(file, normalizedType)) {
    throw new Error(
      normalizedType === "RESUME"
        ? "Only PDF files are allowed for resumes."
        : "Only PDF, JPG, JPEG, and PNG files are allowed."
    );
  }

  if (file.size === 0) {
    throw new Error("The selected file is empty.");
  }

  const MAX_FILE_SIZE = 5 * 1024 * 1024;
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Document must not exceed 5 MB.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("documentType", normalizedType);

  const token = localStorage.getItem("tpo_auth_token");
  const response = await fetch(`${API_BASE}/documents/student`, {
    method: "POST",
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: formData,
  });

  const data = await response.json().catch(() => ({
    success: false,
    message: "Invalid response from server.",
  }));

  checkSession(response);

  if (!response.ok) {
    const error = new Error(
      data.message || `Document upload failed (${response.status})`
    );
    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}
/**
 * Upload the authenticated student's resume.
 * Backend: POST /api/v1/documents/student
 */
export async function uploadMyResumeApi(file) {
  return uploadMyDocumentApi(file, "RESUME");
}

/**
 * Change the authenticated user's password.
 * Backend: POST /api/v1/auth/change-password
 */
export async function changeMyPasswordApi({ currentPassword, newPassword }) {
  return apiClient("/auth/change-password", {
    method: "POST",
    body: { currentPassword, newPassword },
  });
}
