import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { AUDIT_ACTIONS, AUDIT_ENTITIES, getAuditLogsApi } from "../../../api/auditLogs";
import {
  ConsoleButton,
  ConsoleEmptyState,
  ConsoleFilterPanel,
} from "../../../components/console/ConsoleUI";
import Pagination from "../student-directory/Pagination";
import AuditLogDetailModal from "./AuditLogDetailModal";
import {
  formatAuditTimestamp,
  getAuditActionMeta,
  getAuditEntityLabel,
} from "./auditLogUtils";

const DEFAULT_LIMIT = 20;

export default function AuditLogsSection() {
  const [action, setAction] = useState("");
  const [entity, setEntity] = useState("");
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: DEFAULT_LIMIT, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [error, setError] = useState("");
  const [selectedLog, setSelectedLog] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function loadAuditLogs() {
      setLoading(true);
      setError("");
      try {
        const response = await getAuditLogsApi(
          { page, limit, action, entity },
          { signal: controller.signal },
        );
        if (!controller.signal.aborted) {
          setLogs(Array.isArray(response?.data) ? response.data : []);
          setPagination(
            response?.pagination || { page, limit, total: 0, totalPages: 1 },
          );
          setHasLoaded(true);
        }
      } catch (err) {
        if (err?.name === "AbortError") return;
        setError(err?.message || "Failed to fetch audit logs.");
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadAuditLogs();
    return () => controller.abort();
  }, [page, limit, action, entity, reloadKey]);

  const activeFilterCount = Number(Boolean(action)) + Number(Boolean(entity));

  const clearFilters = () => {
    setAction("");
    setEntity("");
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="console-toolbar">
        <ConsoleFilterPanel activeCount={activeFilterCount}>
          <select
            aria-label="Filter by action"
            value={action}
            onChange={(event) => {
              setAction(event.target.value);
              setPage(1);
            }}
            className="console-select"
          >
            <option value="">Action: All actions</option>
            {AUDIT_ACTIONS.map((item) => (
              <option key={item} value={item}>
                {getAuditActionMeta(item).label} ({item})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by entity"
            value={entity}
            onChange={(event) => {
              setEntity(event.target.value);
              setPage(1);
            }}
            className="console-select"
          >
            <option value="">Entity: All entities</option>
            {AUDIT_ENTITIES.map((item) => (
              <option key={item} value={item}>
                {getAuditEntityLabel(item)}
              </option>
            ))}
          </select>

          <select
            aria-label="Rows per page"
            value={limit}
            onChange={(event) => {
              setLimit(Number(event.target.value));
              setPage(1);
            }}
            className="console-select tabular-nums"
          >
            <option value={20}>20 per page</option>
            <option value={50}>50 per page</option>
            <option value={100}>100 per page</option>
          </select>

          {activeFilterCount > 0 && (
            <ConsoleButton variant="quiet" onClick={clearFilters}>
              Clear filters
            </ConsoleButton>
          )}
        </ConsoleFilterPanel>

        <ConsoleButton
          onClick={() => setReloadKey((prev) => prev + 1)}
          disabled={loading}
        >
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </ConsoleButton>
      </div>

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          <span>
            {error}
            {hasLoaded ? " Showing previously loaded records." : ""}
          </span>
          <ConsoleButton
            onClick={() => setReloadKey((prev) => prev + 1)}
            disabled={loading}
          >
            Retry
          </ConsoleButton>
        </div>
      )}

      <section className="console-section overflow-hidden">
        {loading && !hasLoaded ? (
          <div role="status" className="px-5 py-12 text-center text-sm text-gray-500">
            Loading audit logs…
          </div>
        ) : !hasLoaded && error ? (
          <ConsoleEmptyState
            title="Unable to load audit logs"
            message="The request to fetch administrative activity failed. Try again."
            actions={
              <ConsoleButton onClick={() => setReloadKey((prev) => prev + 1)}>
                Retry
              </ConsoleButton>
            }
          />
        ) : logs.length === 0 ? (
          <ConsoleEmptyState
            title={activeFilterCount > 0 ? "No matching audit logs" : "No audit activity yet"}
            message={
              activeFilterCount > 0
                ? "Try clearing or changing your action and entity filters."
                : "Administrative changes to companies, drives, students, documents, and selections will appear here."
            }
            actions={
              activeFilterCount > 0 ? (
                <ConsoleButton onClick={clearFilters}>Clear filters</ConsoleButton>
              ) : undefined
            }
          />
        ) : (
          <div className="console-table-wrap rounded-none border-0">
            <table className="console-table min-w-[760px]">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Description</th>
                  <th>Actor</th>
                  <th className="text-right">Details</th>
                </tr>
              </thead>
              <tbody className={loading ? "opacity-60" : undefined}>
                {logs.map((log) => {
                  const actionMeta = getAuditActionMeta(log.action);
                  return (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap text-xs text-gray-600 tabular-nums">
                        {formatAuditTimestamp(log.createdAt)}
                      </td>
                      <td className="whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${actionMeta.badgeClass}`}
                        >
                          {actionMeta.label}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {getAuditEntityLabel(log.entity)}
                        </div>
                        <div className="text-xs text-gray-500 tabular-nums">
                          #{log.entityId}
                        </div>
                      </td>
                      <td className="max-w-sm text-sm text-gray-700">
                        <span className="line-clamp-2">{log.description || "—"}</span>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="text-sm text-gray-900 tabular-nums">
                          {log.userId ? `User #${log.userId}` : "—"}
                        </div>
                        {log.ipAddress && (
                          <div className="text-xs text-gray-500 tabular-nums">
                            {log.ipAddress}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <ConsoleButton onClick={() => setSelectedLog(log)}>
                          View
                        </ConsoleButton>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {hasLoaded && logs.length > 0 && (
        <Pagination
          currentPage={pagination.page}
          totalPages={Math.max(1, pagination.totalPages || 1)}
          totalItems={pagination.total}
          pageSize={pagination.limit}
          onPageChange={setPage}
          recordLabel="audit log records"
        />
      )}

      <AuditLogDetailModal
        key={selectedLog?.id ?? "empty"}
        log={selectedLog}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
}
