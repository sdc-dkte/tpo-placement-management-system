import { apiClient } from "./client";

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

export async function getAllEligibleStudentsForDriveApi(driveId, params = {}) {
  const first = await getEligibleStudentsForDriveApi(driveId, { ...params, page: 1, limit: 100 });
  const totalPages = first?.pagination?.totalPages || 1;
  if (totalPages <= 1) return first;

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      getEligibleStudentsForDriveApi(driveId, { ...params, page: i + 2, limit: 100 })
    )
  );
  return {
    ...first,
    data: [first.data || [], ...rest.map((r) => r?.data || [])].flat(),
  };
}

export const getMyDriveEligibilityApi = (driveId) =>
  apiClient(`/drives/${driveId}/eligibility/me`);

export const getDriveEmailCampaignsApi = (driveId) =>
  apiClient(`/email-campaigns?driveId=${driveId}`);

export const createEmailCampaignApi = (campaignData) =>
  apiClient("/email-campaigns", { method: "POST", body: campaignData });

export const updateEmailCampaignApi = (campaignId, updateData) =>
  apiClient(`/email-campaigns/${campaignId}`, { method: "PATCH", body: updateData });

export const getCompaniesForSelectApi = () => apiClient("/companies?limit=100");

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

export const getDriveSelectionsApi = (driveId) =>
  apiClient(`/selections?driveId=${driveId}&limit=100`);
