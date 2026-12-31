import { useRef, useState } from "react";
import { X } from "lucide-react";
import { useDialogModal } from "../../../hooks/useDialogModal";
import {
  buildAuditDiffRows,
  formatAuditTimestamp,
  getAuditActionMeta,
  getAuditEntityLabel,
} from "./auditLogUtils";

export default function AuditLogDetailModal({ log, onClose }) {
  const dialogRef = useRef(null);
  const [showRaw, setShowRaw] = useState(false);

  useDialogModal(dialogRef, Boolean(log));

  if (!log) return null;

  const actionMeta = getAuditActionMeta(log.action);
  const diffRows = buildAuditDiffRows(log.oldData, log.newData);
  const hasSnapshot = log.oldData !== null && log.oldData !== undefined
    || log.newData !== null && log.newData !== undefined;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="audit-log-detail-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className="console-dialog console-drawer fixed inset-y-0 left-auto right-0 m-0 h-dvh max-h-none w-full max-w-2xl border border-gray-200 bg-white p-0"
    >
      <div className="flex h-full min-h-0 flex-col">
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wide text-gray-500">
              Audit log entry
            </p>
            <h2
              id="audit-log-detail-title"
              tabIndex={-1}
              className="mt-1 flex flex-wrap items-center gap-2 text-base font-semibold text-gray-900"
            >
              <span>{getAuditEntityLabel(log.entity)}</span>
              <span className="text-sm font-normal text-gray-500 tabular-nums">
                #{log.entityId}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${actionMeta.badgeClass}`}
              >
                {actionMeta.label}
              </span>
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close audit log details"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-gray-200 text-gray-500 transition-colors hover:bg-slate-50 hover:text-gray-900"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
          <dl className="grid grid-cols-1 gap-4 rounded border border-gray-200 bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-gray-500">Timestamp</dt>
              <dd className="mt-1 text-sm font-medium text-gray-900 tabular-nums">
                {formatAuditTimestamp(log.createdAt)}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-gray-500">Log ID</dt>
              <dd className="mt-1 text-sm font-medium text-gray-900 tabular-nums">
                #{log.id}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-gray-500">Actor</dt>
              <dd className="mt-1 text-sm font-medium text-gray-900 tabular-nums">
                {log.userId ? `User #${log.userId}` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-gray-500">IP address</dt>
              <dd className="mt-1 text-sm font-medium text-gray-900 tabular-nums">
                {log.ipAddress || "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-gray-500">Description</dt>
              <dd className="mt-1 text-sm text-gray-900">
                {log.description || "No description recorded."}
              </dd>
            </div>
          </dl>

          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-gray-900">Recorded changes</h3>
              {hasSnapshot && (
                <button
                  type="button"
                  onClick={() => setShowRaw((prev) => !prev)}
                  className="text-xs font-medium text-gray-600 underline-offset-2 hover:text-gray-900 hover:underline"
                >
                  {showRaw ? "Hide raw JSON" : "Show raw JSON"}
                </button>
              )}
            </div>

            {diffRows.length > 0 ? (
              <div className="console-table-wrap">
                <table className="console-table">
                  <thead>
                    <tr>
                      <th>Field</th>
                      <th>Before</th>
                      <th>After</th>
                    </tr>
                  </thead>
                  <tbody>
                    {diffRows.map((row) => (
                      <tr key={row.field}>
                        <td className="font-mono text-xs text-gray-900">{row.field}</td>
                        <td className="max-w-[200px] break-words text-xs text-gray-600">{row.before}</td>
                        <td className="max-w-[200px] break-words text-xs font-medium text-gray-900">{row.after}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="rounded border border-gray-200 bg-white px-4 py-3 text-sm text-gray-500">
                {hasSnapshot
                  ? "No field-level changes detected between before and after snapshots."
                  : "No data snapshot was recorded for this event."}
              </p>
            )}

            {showRaw && hasSnapshot && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-gray-600">Previous data</p>
                  <pre className="max-h-64 overflow-auto rounded border border-gray-200 bg-slate-50 p-3 font-mono text-xs text-gray-800">
                    {log.oldData !== null && log.oldData !== undefined
                      ? JSON.stringify(log.oldData, null, 2)
                      : "null"}
                  </pre>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-gray-600">New data</p>
                  <pre className="max-h-64 overflow-auto rounded border border-gray-200 bg-slate-50 p-3 font-mono text-xs text-gray-800">
                    {log.newData !== null && log.newData !== undefined
                      ? JSON.stringify(log.newData, null, 2)
                      : "null"}
                  </pre>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </dialog>
  );
}
