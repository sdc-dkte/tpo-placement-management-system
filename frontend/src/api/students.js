import { apiClient } from "./client";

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

/**
 * Upload student CSV batch file.
 */

export async function uploadStudentBatchCsvApi(file) {
  const formData = new FormData();
  formData.append("file", file);

  const token = localStorage.getItem("tpo_auth_token");
  const API_BASE =
    import.meta.env.VITE_API_BASE_URL || "/api/v1";

  const response = await fetch(`${API_BASE}/import/students`, {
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

/**
 * Download a verified candidate document with authentication.
 * Matches backend: GET /api/v1/documents/:documentId/download
 */
export async function downloadStudentDocumentApi(documentId, fileName) {
  const token = localStorage.getItem("tpo_auth_token");
  const API_BASE =
    import.meta.env.VITE_API_BASE_URL || "/api/v1";

  const response = await fetch(
    `${API_BASE}/documents/${documentId}/download`,
    {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(errorData?.message || `Failed to download document (${response.status})`);
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName || `document-${documentId}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * View a student document in a new browser tab with authentication.
 * Matches backend: GET /api/v1/documents/:documentId/download
 */

export async function viewStudentDocumentApi(documentId) {
  const token = localStorage.getItem("tpo_auth_token");
  const API_BASE =
    import.meta.env.VITE_API_BASE_URL || "/api/v1";

  const response = await fetch(
    `${API_BASE}/documents/${documentId}/download`,
    {
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
    }
  );

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message || `Failed to open document (${response.status})`
    );
  }

  if (!data?.downloadUrl) {
    throw new Error("Document download URL was not returned.");
  }

  window.open(data.downloadUrl, "_blank", "noopener,noreferrer");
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
 * Upload the authenticated student's resume.
 * Backend: POST /api/v1/documents/student
 * Fields: file, documentType
 * Allowed: PDF, maximum 5 MB.
 */

export async function uploadMyResumeApi(file) {
  if (!file) {
    throw new Error("Please select a resume file.");
  }

  if (file.type !== "application/pdf") {
    throw new Error("Only PDF files are allowed.");
  }

  const MAX_FILE_SIZE = 5 * 1024 * 1024;

  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Resume must not exceed 5 MB.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("documentType", "RESUME");

  const token = localStorage.getItem("tpo_auth_token");
  const API_BASE =
    import.meta.env.VITE_API_BASE_URL || "/api/v1";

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

  if (!response.ok) {
    const error = new Error(
      data.message || `Resume upload failed (${response.status})`
    );

    error.status = response.status;
    error.data = data;
    throw error;
  }

  return data;
}
