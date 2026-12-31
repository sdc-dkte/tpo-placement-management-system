import { apiClient } from "./client";

export const AUDIT_ACTIONS = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "IMPORT",
  "APPROVE",
  "REVOKE",
  "SEND",
  "LOGIN",
];

export const AUDIT_ENTITIES = [
  "Company",
  "PlacementDrive",
  "Student",
  "StudentSelection",
  "StudentDocument",
  "StudentImportBatch",
];

export async function getAuditLogsApi(params = {}, options = {}) {
  const query = new URLSearchParams();

  if (params.page) query.set("page", String(params.page));
  if (params.limit) query.set("limit", String(params.limit));
  if (params.action) query.set("action", params.action);
  if (params.entity) query.set("entity", params.entity);

  const queryString = query.toString();
  const endpoint = queryString ? `/audit-logs?${queryString}` : "/audit-logs";

  return apiClient(endpoint, options);
}
