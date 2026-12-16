# Remaining placement-drive backend handoff

Updated 17 December 2026 after merged PRs #44 (eligibility exceptions) and #45 (selection corrections/voiding). The frontend now uses those actual contracts; the earlier proposed endpoints are superseded.

## Contracts now consumed

All routes below are under `/api/v1`, authenticated and TPO-only except the student eligibility route.

| Action | Endpoint | Request / response consumed |
| --- | --- | --- |
| Read effective eligibility | `GET /eligibility/drives/:driveId/students/:studentId` | `data.isEligible`, `isExceptionApproved`, `failedCriteria`, `exception`, `status` |
| Approve participation | `POST /eligibility/drives/:driveId/students/:studentId/exception` | `{ "reasonCode": "RECRUITER_APPROVAL" }`; returns saved exception |
| Revoke participation approval | `POST /eligibility/drives/:driveId/students/:studentId/exception/revoke` | `{ "reasonCode": "RECRUITER_WITHDREW_APPROVAL" }`; returns revoked exception |
| Read selection/version/history | `GET /selections/:selectionId` | `data.selectionId`, integer `version`, `isVoided`, `status`, `packageLPA`, `correctionHistory` |
| Correct selection | `POST /selections/:selectionId/corrections` | `{ "action": "UPDATE", "expectedVersion": 3, "reasonCode": "DATA_ENTRY_ERROR", "packageLPA": 12.5 }` |
| Void erroneous selection | same corrections endpoint | `{ "action": "VOID", "expectedVersion": 3, "reasonCode": "DATA_ENTRY_ERROR" }` |
| Student eligibility | `GET /drives/:driveId/eligibility/me` | Student-only; displays effective eligibility and TPO exception |

Approval reasons: `RECRUITER_APPROVAL`, `COLLEGE_APPROVED`, `OTHER`. Revocation reasons: `RECRUITER_WITHDREW_APPROVAL`, `OTHER`. Correction reasons: `DATA_ENTRY_ERROR`, `RECRUITER_CONFIRMED_CORRECTION`, `OTHER`. Only `OTHER` sends non-empty `reasonDetails`. Routine selection creation and offer acceptance/decline do not require a reason.

The frontend uses server decisions, preserves failed-rule explanations, sends loaded selection versions, and requires reload after a correction/exception write error. It does not create browser-only approvals or apply migrations.

## 1. Selection recording must consume approved academic exceptions

**User-facing limitation:** A student can become eligible to participate through #44, appear in the eligible roster/noticeboard, and receive outreach, but selection recording still rejects the original failed academic criteria. `backend/src/services/selection.service.js:createOfficialSelection` calls `evaluateStudentEligibility` without fetching/passing the active drive exception. The frontend therefore blocks these entries during advisory selection review and explains the missing backend support. The backend remains authoritative on submission.

**Existing contract:** `POST /selections` accepts `{ "studentId": 42, "driveId": 9, "packageLPA": 12.5 }`; `POST /selections/bulk` accepts `{ "driveId": 9, "packageLPA": 12.5, "prns": ["26CSE001"] }`. Both use the selection service. No new endpoint is required to address this inconsistency.

Expected bulk success remains:

```json
{
  "success": true,
  "data": {
    "total": 1,
    "successful": 1,
    "failed": 0,
    "skipped": 0,
    "results": [{ "prn": "26CSE001", "status": "SUCCESS", "selectionId": 7 }]
  }
}
```

**Validation and policy decisions:** The backend team must decide and enforce whether an approved participation exception permits official selection when academic criteria fail. If supported, resolve the current exception inside the selection transaction, preserve active-account/company/drive checks, enforce revocation and concurrency, and retain original academic data. Approval must not bypass the existing one-active-official-selection restriction. Supporting multiple official placements is a separate policy/data-model decision requiring explicit design.

**Acceptance criteria:** For a student with no existing official selection, approval produces consistent eligibility and recording outcomes across the roster, student check, single-create, and bulk-create endpoints. Revoked/missing approval restores normal academic validation. Duplicate/concurrent selections remain protected. Tests cover approval, revocation, inactive students, failed criteria, and both creation paths. Once the contract is confirmed and deployed, the frontend will remove its explicit waived-criteria recording block and rely on the unchanged selection request/results.

## 2. Backend-team review of existing branch differences

These predate this update and were preserved while merging `main`:

- `dashboard.controller.js`: active-account filters change college/department counts and placement metrics. This affects reporting semantics across workflows and needs backend-team review.
- `student.controller.js`: student directory responses additionally select `user.isActive` for the existing frontend.
- `selection.controller.js`: bulk PRNs accept two digits, 2–4 uppercase letters, and 3–4 digits, preserving the prior branch behavior. Confirm the intended format against student creation/import, which may use a different validator.

This frontend update adds no backend implementation or schema change and does not apply any of the merged migrations. Backend owners should confirm migration/deployment readiness for #44 and #45 before operational use.

Browser verification on 17 December confirmed that the currently running local service still returns older responses without exception flags/failed criteria or selection versions/void state. The new dialogs now show these actions as unavailable until the current contracts are deployed. UI saving scenarios were verified with intercepted responses; real persistence remains unverified. See `PLACEMENT_DRIVE_WORKFLOW_REVIEW.md` for the exact checks and limits.

## 3. Email delivery and optional improvements

Backend email campaign confirmation/sending/recipient tracking remains in open PR #36 and is not integrated as completed functionality. Current Gmail behavior prepares reviewed BCC batches from fresh eligible recipients, persists templates through existing APIs, and opens Gmail compose links. The user sends in Gmail; the portal cannot verify saving or sending.

Optional future contracts remain an authoritative selection preview, clearer bulk retry-versus-other-drive outcomes, and batch student eligibility checks. They are not required for the current frontend implementation. If persistent Gmail drafts or verified delivery become a requirement, backend-owned OAuth/token storage/Gmail integration needs a separately authorized design.

This handoff stays in the repository. No message or ticket has been sent to the backend team.
