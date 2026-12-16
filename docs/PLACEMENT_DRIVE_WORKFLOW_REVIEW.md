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
- `npm run test:drives --prefix frontend` — 21 tests covering pagination, partial eligibility failures, Gmail batching/validation, selection batching/recovery, advisory review, reason validation, correction payload/version checks, unsupported-backend guards, and real frontend API-client requests against mocked responses for the merged contracts.
- `npm run build --prefix frontend` — production build; the analytics-inclusive bundle has Vite's existing size advisory.
- `git diff --check`; targeted syntax check of the conflicted selection controller after merge.

Browser verification is recorded below. Live writes against a migrated backend remain unverified. API-client tests simulate HTTP responses; they do not certify backend deployment or database migrations. Prior local browser/prototype notes and the old requirements PDF/screenshots are historical artifacts, not current deployment evidence.

## Browser verification — 17 December 2026

Verified the actual Vite frontend in the shared browser at desktop sizes and 390×844. Used the existing local backend for authentication and read requests. Its process was started on 9 December and returns the older contracts: individual eligibility omits `isExceptionApproved`/`failedCriteria`, and selection detail omits `version`/`isVoided`. This prevents verification of the merged exception/correction write APIs against the running service.

### Live reads and UI checks

- Drive list loaded all five local drives. Upcoming filtering and a no-match search changed only the table; ongoing/upcoming/placed KPI totals stayed unchanged.
- Detail pages loaded eligible/ineligible candidates and official selections. A cancelled drive exposed only its terminal status and disabled recording selections.
- Creation loaded active companies and company-specific job roles. Changing companies updated the role and suggested title.
- Bulk PRN review normalized case, removed a duplicate, identified an existing selection and invalid PRN, and kept confirmation disabled until acknowledged.
- Gmail preparation produced a reviewed compose link with ten BCC recipients and one To address, rendered placeholders, and no unresolved tokens. Before acknowledgment the link had no usable `href`. Refreshing the roster invalidated it. Gmail was not opened and no email was sent.
- The student noticeboard loaded two active drives and three historical drives, including cancellation. Historical cards did not show current eligibility.
- At 390×844, the list, details, creation/edit dialogs and student noticeboard stayed within the viewport; wide tables/tabs scrolled inside their containers.

### Intercepted response scenarios

All seven drive/selection/exception write attempts in this run were intercepted inside the test tab and never reached the backend. These checks validate frontend behavior, not database persistence:

- Corrected CTC submitted the loaded version and only the changed amount; success refreshed the displayed amount.
- A delayed correction disabled inputs/close controls and resisted Escape. A stale-version response retained an error and disabled resubmission until reload; reload fetched the newer version. Voiding sent no edit fields and removed the fixture record from the active roster.
- `OTHER` required explanation text. Predefined correction/exception reasons omitted `reasonDetails`.
- Exception approval moved the candidate to the effective eligible view with an exception badge and underlying failed rules. Revocation offered only revocation reasons and returned the candidate to the ineligible view.
- Rejected creation/edit saves retained entered values and showed the error. Cancelling the discard prompt retained an edited title; confirming closed the form.
- A student eligibility fixture displayed the exception badge/waived checks. A second card's failure left the healthy card visible; retry recovered the failed card.

### Issues found and fixed

1. Older backend responses enabled incomplete forms (including an empty selection version). The dialogs now require the merged contract fields and show a clear unavailable-service message with reload, without editable controls. Rechecked both guards against the live older backend; added regression coverage.
2. The mobile edit dialog initially focused its bottom Cancel button while fields loaded, opening scrolled past the heading. Async placement-drive dialogs now focus their heading and start at scroll position zero. Rechecked the mobile edit and eligibility headings.

The observed browser scenarios produced no uncaught page errors. Interceptors were removed, the TPO session restored, and the verification tab closed. Backend source, migrations, and official placement/drive records were not changed. Backend deployment and real exception/correction persistence remain backend-owned prerequisites for a complete integration test.
