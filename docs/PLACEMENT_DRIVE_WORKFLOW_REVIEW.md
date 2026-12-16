# Placement-drive integration status

Updated 17 December 2026 for PR #21 against `main` at `daad154`.

## Included updates

The branch now includes the merged analytics shell/overview (#41, #42), academic import backend (#37), Cloudinary backend foundation (#38), Express app separation (#40), eligibility exceptions (#44), and selection corrections/voiding (#45). Open dashboard (#35), email dispatch (#36), and drive-management follow-up PRs (#19, #22) remain separate; their unmerged contracts are not assumed available.

Local frontend changes are included: shared directory/drive console components, pagination, guarded student/drive forms, academic correction, drive editing, selection batching with per-student CTCs and response-loss recovery, and Gmail BCC batches. Existing analytics routes remain available through the data router needed for unsaved-template navigation protection.

## Connected workflows

- Drive list/detail/create/edit, criteria replacement, and dedicated status transitions, including cancellation.
- Complete eligible/ineligible rosters and official selections loaded from paginated backend responses.
- Participation exception approval/revocation using #44's actual `/eligibility/drives/:driveId/students/:studentId/exception` routes. Dialogs reload current eligibility and require operation-specific reason categories; details are required only for `OTHER`.
- Exception badges in TPO rosters and the student noticeboard, retaining underlying failed criteria. Gmail batches use a fresh effective eligible roster, including approved participants; roster refreshes invalidate previously prepared links.
- Selection CTC/final-status corrections and erroneous-record voiding through #45's corrections API. Dialogs fetch the latest record, send its integer `expectedVersion`, show correction history, and require reload after write errors rather than automatically retrying an uncertain write.
- Normal offer acceptance/decline continues to use the existing status API without requiring a correction reason.
- Academic review fetches the original selection separately because the current student-detail response exposes placement summaries rather than a nested selection.
- Drive counts use the complete drive list independently of table filters. Placed-student totals use dashboard semantics (active students with selected/accepted offers); unavailable totals display a dash instead of substituting drive counts that may include declined/voided selections.
- Per-drive official selection counts come from the complete non-voided selections response because drive relation counts include voided history. Unavailable counts display a dash, not a fabricated zero.
- CSV export is an eligible roster with a blank attendance column, not a record of attendance.

## Backend gaps and ownership

See [BACKEND_TEAM_REQUIREMENTS.md](BACKEND_TEAM_REQUIREMENTS.md) for the concrete remaining handoff. In particular, the merged selection service does not yet consume participation exceptions. The frontend shows approved participation but blocks recording a selection against waived criteria, with an explicit explanation. An existing non-voided selection also prevents a second official selection.

Email templates use existing persistence APIs. Gmail compose links require review and sending inside Gmail. Backend campaign confirmation, delivery, and recipient tracking remain pending in open PR #36; Gmail opening does not verify draft saving or delivery.

No new backend implementation or database migration was added in this update. The merge conflict retained the branch's earlier expanded bulk PRN format. Earlier branch changes to dashboard active-student counting, the student `isActive` response field, and bulk PRN validation remain in the diff and require backend-team review. They have not been silently reverted or represented as newly approved backend policy.

## Validation

- `npm run lint --prefix frontend`
- `npm run test:drives --prefix frontend` — 20 tests covering pagination, partial eligibility failures, Gmail batching/validation, selection batching/recovery, advisory review, reason validation, correction payload/version checks, and real frontend API-client requests against mocked responses for the merged contracts.
- `npm run build --prefix frontend` — production build; the analytics-inclusive bundle has Vite's existing size advisory.
- `git diff --check`; targeted syntax check of the conflicted selection controller after merge.

Browser verification and live writes against a migrated backend were not performed for this update. API-client tests simulate HTTP responses; they do not certify backend deployment or database migrations. Prior local browser/prototype notes and the old requirements PDF/screenshots are historical artifacts, not current deployment evidence.
