import { apiClient } from "./client";
import { collectPages } from "../utils/pagination";

function buildQuery(params = {}, keys = []) {
  const query = new URLSearchParams();
  for (const key of keys) {
    const val = params[key];
    if (val === undefined || val === null || val === "" || val === "ALL") continue;
    const normalized = typeof val === "string" ? val.trim() : val;
    if (normalized !== "") query.append(key, normalized);
  }
  const qs = query.toString();
  return qs ? `?${qs}` : "";
}

export const getDrivesApi = (params = {}) =>
  apiClient(
    `/drives${buildQuery(params, [
      "search",
      "status",
      "companyId",
      "departmentId",
      "graduationYear",
      "sortBy",
      "sortOrder",
      "page",
      "limit",
    ])}`
  );

export const getDriveByIdApi = (driveId) => apiClient(`/drives/${driveId}`);

export const createDriveApi = (driveData) =>
  apiClient("/drives", { method: "POST", body: driveData });

export const updateDriveStatusApi = (driveId, status) =>
  apiClient(`/drives/${driveId}/status`, { method: "PATCH", body: { status } });

export const getEligibleStudentsForDriveApi = (driveId, params = {}) =>
  apiClient(
    `/drives/${driveId}/eligible-students${buildQuery(params, [
      "statusFilter",
      "search",
      "departmentId",
      "page",
      "limit",
    ])}`
  );

export const getAllEligibleStudentsForDriveApi = (driveId, params = {}) =>
  collectPages(page => getEligibleStudentsForDriveApi(driveId, { ...params, page, limit: 100 }));

export const getMyDriveEligibilityApi = (driveId) =>
  apiClient(`/drives/${driveId}/eligibility/me`);

export const getRecentEmailCampaignsApi = (limit = 3) =>
  apiClient(`/email-campaigns?limit=${limit}`);

export const getDriveEmailCampaignsApi = (driveId) =>
  apiClient(`/email-campaigns?driveId=${driveId}&status=DRAFT&limit=100`);

export const createEmailCampaignApi = (campaignData) =>
  apiClient("/email-campaigns", { method: "POST", body: campaignData });

export const updateEmailCampaignApi = (campaignId, updateData) =>
  apiClient(`/email-campaigns/${campaignId}`, { method: "PATCH", body: updateData });

export const getCompaniesForSelectApi = () => collectPages(page => apiClient(`/companies?isActive=true&limit=100&page=${page}`));

export const createCompanyQuickApi = (companyData) =>
  apiClient("/companies", { method: "POST", body: companyData });

export const getCompanyJobRolesForSelectApi = (companyId) =>
  apiClient(`/companies/${companyId}/job-roles`);

export const createJobRoleQuickApi = (companyId, roleData) =>
  apiClient(`/companies/${companyId}/job-roles`, { method: "POST", body: roleData });

export const bulkCreateSelectionsApi = ({ driveId, packageLPA, prns }) =>
  apiClient("/selections/bulk", {
    method: "POST",
    body: { driveId: Number(driveId), packageLPA: Number(packageLPA), prns },
  });

export const previewSelectionsApi = ({ driveId, packageLPA, prns }) =>
  apiClient("/selections/preview", {
    method: "POST",
    body: { driveId: Number(driveId), packageLPA: Number(packageLPA), prns },
  });

export const getDriveSelectionsApi = (driveId) =>
  collectPages(page => apiClient(`/selections?driveId=${driveId}&limit=100&page=${page}`));
export const getAllSelectionsApi = () =>
  collectPages(page => apiClient(`/selections?limit=100&page=${page}`));
export const getStudentOfficialSelectionApi = async prn => {
  const response = await collectPages(page => apiClient(`/selections?search=${encodeURIComponent(prn)}&limit=100&page=${page}`));
  return response.data.find(selection => selection.PRN === prn) || null;
};

export const getAllDrivesApi = params => collectPages(page => getDrivesApi({ ...params, limit: 100, page }));

export async function getDrivePageApi({ ctcRange = "all", page = 1, limit = 20, ...params } = {}) {
  if (ctcRange === "all") return getDrivesApi({ ...params, page, limit });

  // The API has no package filter; filter the complete result before paginating.
  const response = await getAllDrivesApi(params);
  const matches = response.data.filter(drive => {
    const ctc = Number(drive.packageLPA);
    if (!Number.isFinite(ctc) || ctc <= 0) return false;
    if (ctcRange === "high") return ctc > 10;
    if (ctcRange === "mid") return ctc >= 6 && ctc <= 10;
    return ctc < 6;
  });
  const totalPages = Math.ceil(matches.length / limit);
  const currentPage = Math.max(1, Math.min(page, totalPages || 1));
  return {
    ...response,
    data: matches.slice((currentPage - 1) * limit, currentPage * limit),
    pagination: { page: currentPage, limit, total: matches.length, totalPages },
  };
}

export const updateSelectionStatusApi = (id, status) => apiClient(`/selections/${id}/status`, { method: "PATCH", body: { status } });
export const getSelectionApi = id => apiClient(`/selections/${id}`);
export const updateDriveApi = (id, body) => apiClient(`/drives/${id}`, { method: "PATCH", body });
export const replaceDriveCriteriaApi = (id, body) => apiClient(`/drives/${id}/eligibility-criteria`, { method: "PUT", body });

export const getStudentDriveEligibilityApi = (driveId, studentId) =>
  apiClient(`/eligibility/drives/${driveId}/students/${studentId}`);
export const approveDriveExceptionApi = (driveId, studentId, body) =>
  apiClient(`/eligibility/drives/${driveId}/students/${studentId}/exception`, { method: "POST", body });
export const revokeDriveExceptionApi = (driveId, studentId, body) =>
  apiClient(`/eligibility/drives/${driveId}/students/${studentId}/exception/revoke`, { method: "POST", body });
export const correctSelectionApi = (selectionId, body) =>
  apiClient(`/selections/${selectionId}/corrections`, { method: "POST", body });
