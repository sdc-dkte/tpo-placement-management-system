
import { apiClient } from "./client";

/**
 * Fetch paginated companies with optional search and active-status filtering.
 * GET /api/v1/companies
 */
export async function getCompaniesApi(params = {}) {
    const query = new URLSearchParams();

    if (params.page) query.append("page", params.page);
    if (params.limit) query.append("limit", params.limit);

    if (params.search?.trim()) {
        query.append("search", params.search.trim());
    }

    if (params.isActive !== undefined && params.isActive !== "ALL") {
        query.append("isActive", params.isActive);
    }

    const queryString = query.toString();
    const endpoint = queryString
        ? `/companies?${queryString}`
        : "/companies";

    return apiClient(endpoint);
}

/**
 * Fetch a company's complete details.
 * GET /api/v1/companies/:companyId
 */
export async function getCompanyByIdApi(companyId) {
    return apiClient(`/companies/${companyId}`);
}

/**
 * Create a new company.
 * POST /api/v1/companies
 */
export async function createCompanyApi(companyData) {
    return apiClient("/companies", {
        method: "POST",
        body: companyData,
    });
}

/**
 * Update company details or active status.
 * PATCH /api/v1/companies/:companyId
 */
export async function updateCompanyApi(companyId, updateData) {
    const allowedFields = ["name", "website", "description", "isActive"];

    const payload = {};

    for (const field of allowedFields) {
        if (updateData[field] !== undefined) {
            payload[field] = updateData[field];
        }
    }

    return apiClient(`/companies/${companyId}`, {
        method: "PATCH",
        body: payload,
    });
}

/**
 * Fetch paginated placement history for a company.
 * GET /api/v1/companies/:companyId/placements
 */
export async function getCompanyPlacementsApi(companyId, params = {}) {
    const query = new URLSearchParams();

    if (params.page) query.append("page", params.page);
    if (params.limit) query.append("limit", params.limit);

    const queryString = query.toString();
    const endpoint = queryString
        ? `/companies/${companyId}/placements?${queryString}`
        : `/companies/${companyId}/placements`;

    return apiClient(endpoint);
}

/**
 * Fetch all job roles belonging to a company.
 * GET /api/v1/companies/:companyId/job-roles
 */
export async function getCompanyJobRolesApi(companyId) {
    return apiClient(`/companies/${companyId}/job-roles`);
}

/**
 * Create a job role for a company.
 * POST /api/v1/companies/:companyId/job-roles
 */
export async function createCompanyJobRoleApi(companyId, roleData) {
    return apiClient(`/companies/${companyId}/job-roles`, {
        method: "POST",
        body: roleData,
    });
}

/**
 * Fetch an individual job role.
 * GET /api/v1/job-roles/:jobRoleId
 */
export async function getJobRoleByIdApi(jobRoleId) {
    return apiClient(`/job-roles/${jobRoleId}`);
}

/**
 * Update an existing job role.
 * PATCH /api/v1/job-roles/:jobRoleId
 */
export async function updateJobRoleApi(jobRoleId, updateData) {
    const allowedFields = ["title", "domain", "description"];

    const payload = {};

    for (const field of allowedFields) {
        if (updateData[field] !== undefined) {
            payload[field] = updateData[field];
        }
    }

    return apiClient(`/job-roles/${jobRoleId}`, {
        method: "PATCH",
        body: payload,
    });
}

/**
 * Delete a job role.
 * DELETE /api/v1/job-roles/:jobRoleId
 *
 * Backend returns HTTP 204 on success.
 */
export async function deleteJobRoleApi(jobRoleId) {
    await apiClient(`/job-roles/${jobRoleId}`, {
        method: "DELETE",
    });
}
