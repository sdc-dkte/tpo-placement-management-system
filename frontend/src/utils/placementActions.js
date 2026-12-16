export const APPROVAL_REASONS = [
  ["RECRUITER_APPROVAL", "Recruiter approval"],
  ["COLLEGE_APPROVED", "College-approved exception"],
  ["OTHER", "Other"],
];
export const REVOCATION_REASONS = [
  ["RECRUITER_WITHDREW_APPROVAL", "Recruiter withdrew approval"],
  ["OTHER", "Other"],
];
export const CORRECTION_REASONS = [
  ["DATA_ENTRY_ERROR", "Data-entry error"],
  ["RECRUITER_CONFIRMED_CORRECTION", "Recruiter-confirmed correction"],
  ["OTHER", "Other"],
];

export function requireExceptionContract(record) {
  if (typeof record?.isExceptionApproved !== "boolean" || !Array.isArray(record.failedCriteria)) {
    throw new Error("Participation exceptions are unavailable. The placement service needs to be updated.");
  }
  return record;
}

export function requireCorrectionContract(record) {
  if (!Number.isSafeInteger(record?.version) || record.version < 1 || typeof record.isVoided !== "boolean") {
    throw new Error("Selection corrections are unavailable. The placement service needs to be updated.");
  }
  return record;
}

export function buildReasonPayload(reasonCode, reasonDetails, allowedReasons) {
  if (!allowedReasons.some(([code]) => code === reasonCode)) throw new Error("Choose a reason for this action.");
  if (reasonCode !== "OTHER") return { reasonCode };
  const details = reasonDetails.trim();
  if (!details) throw new Error("Describe the reason when choosing Other.");
  return { reasonCode, reasonDetails: details };
}

export function buildCorrectionPayload(record, { action, status, packageLPA, reasonCode, reasonDetails }) {
  if (record.isVoided) throw new Error("This selection has already been voided.");
  if (!Number.isSafeInteger(record.version) || record.version < 1) throw new Error("Reload the selection to get its current version.");
  const payload = { action, expectedVersion: record.version, ...buildReasonPayload(reasonCode, reasonDetails, CORRECTION_REASONS) };
  if (action === "VOID") return payload;
  if (action !== "UPDATE") throw new Error("Choose a valid correction action.");
  if (!["SELECTED", "OFFER_ACCEPTED", "OFFER_DECLINED"].includes(status)) throw new Error("Choose a valid offer status.");
  const amount = Number(packageLPA);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error("CTC must be a positive number.");
  if (status !== record.status) payload.status = status;
  if (amount !== Number(record.packageLPA)) payload.packageLPA = amount;
  if (!("status" in payload) && !("packageLPA" in payload)) throw new Error("Change the CTC or offer status before saving.");
  return payload;
}
