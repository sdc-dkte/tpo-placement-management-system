import test from "node:test";
import assert from "node:assert/strict";
import { APPROVAL_REASONS, REVOCATION_REASONS, buildReasonPayload, buildCorrectionPayload, requireCorrectionContract, requireExceptionContract } from "../src/utils/placementActions.js";

const record = { version: 3, status: "OFFER_ACCEPTED", packageLPA: 12, isVoided: false };
const fields = { action: "UPDATE", status: "OFFER_DECLINED", packageLPA: "12", reasonCode: "DATA_ENTRY_ERROR", reasonDetails: "old hidden text" };

test("older API responses cannot enable unsupported exception or correction forms", () => {
  assert.throws(() => requireExceptionContract({ isEligible: false, reasons: ["Low CGPA"] }), /exceptions are unavailable/);
  assert.throws(() => requireExceptionContract({ isExceptionApproved: false }), /exceptions are unavailable/);
  assert.throws(() => requireCorrectionContract({ status: "SELECTED", packageLPA: 10 }), /corrections are unavailable/);
  assert.throws(() => requireCorrectionContract({ ...record, version: "3" }), /corrections are unavailable/);
  assert.equal(requireCorrectionContract(record), record);
  const eligibility = { isExceptionApproved: false, failedCriteria: ["Low CGPA"] };
  assert.equal(requireExceptionContract(eligibility), eligibility);
});

test("exception actions require operation-specific reasons and details only for Other", () => {
  assert.deepEqual(buildReasonPayload("COLLEGE_APPROVED", "hidden details", APPROVAL_REASONS), { reasonCode: "COLLEGE_APPROVED" });
  assert.throws(() => buildReasonPayload("COLLEGE_APPROVED", "", REVOCATION_REASONS), /Choose a reason/);
  assert.throws(() => buildReasonPayload("OTHER", "   ", APPROVAL_REASONS), /Describe/);
  assert.deepEqual(buildReasonPayload("OTHER", "  Confirmed with recruiter  ", REVOCATION_REASONS), { reasonCode: "OTHER", reasonDetails: "Confirmed with recruiter" });
});
test("corrections preserve the loaded version and submit only changed fields", () => {
  assert.deepEqual(buildCorrectionPayload(record, fields), { action: "UPDATE", expectedVersion: 3, reasonCode: "DATA_ENTRY_ERROR", status: "OFFER_DECLINED" });
  assert.deepEqual(buildCorrectionPayload(record, { ...fields, status: record.status, packageLPA: "24" }), { action: "UPDATE", expectedVersion: 3, reasonCode: "DATA_ENTRY_ERROR", packageLPA: 24 });
  assert.throws(() => buildCorrectionPayload(record, { ...fields, status: record.status }), /Change the CTC/);
});
test("voiding omits edit fields and refuses a voided or unversioned record", () => {
  assert.deepEqual(buildCorrectionPayload(record, { ...fields, action: "VOID" }), { action: "VOID", expectedVersion: 3, reasonCode: "DATA_ENTRY_ERROR" });
  assert.throws(() => buildCorrectionPayload({ ...record, isVoided: true }, fields), /already been voided/);
  assert.throws(() => buildCorrectionPayload({ ...record, version: undefined }, fields), /current version/);
});
test("invalid CTC, offer status and correction reasons cannot be submitted", () => {
  for (const packageLPA of ["", "0", "-1", "NaN", "Infinity"]) assert.throws(() => buildCorrectionPayload(record, { ...fields, packageLPA }), /positive number/);
  assert.throws(() => buildCorrectionPayload(record, { ...fields, status: "VOID" }), /offer status/);
  assert.throws(() => buildCorrectionPayload(record, { ...fields, reasonCode: "RECRUITER_APPROVAL" }), /Choose a reason/);
});
