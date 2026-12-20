
import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  Activity,
  ArrowUpDown,
  BriefcaseBusiness,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock3,
  Eye,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  X,
} from "lucide-react";

import { apiClient } from "../../api/client";
import {
  getCompaniesApi,
  getCompanyJobRolesApi,
} from "../../api/companies";

import BulkPrnPasteModal from "./drives/BulkPrnPasteModal";

const PAGE_SIZE = 20;

const STATUS_TABS = [
  { id: "ALL", label: "All Drives" },
  { id: "ONGOING", label: "Ongoing & Shortlisting" },
  { id: "UPCOMING", label: "Upcoming Drives" },
  { id: "COMPLETED", label: "Completed Drives" },
];

const STATUS_META = {
  UPCOMING: {
    label: "Upcoming",
    classes: "border-blue-200 bg-blue-50 text-blue-700",
  },
  ONGOING: {
    label: "Ongoing",
    classes: "border-emerald-200 bg-emerald-50 text-emerald-700",
  },
  COMPLETED: {
    label: "Completed",
    classes: "border-slate-200 bg-slate-100 text-slate-600",
  },
  CANCELLED: {
    label: "Cancelled",
    classes: "border-rose-200 bg-rose-50 text-rose-700",
  },
};

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function rowsFrom(payload) {
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.data)) return payload.data.data;
  if (Array.isArray(payload)) return payload;

  return [];
}

function formatDate(value, includeTime = false) {
  if (!value) return "Not scheduled";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Not scheduled";
  }

  return date.toLocaleString(
    "en-IN",
    includeTime
      ? {
          day: "2-digit",
          month: "short",
          year: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }
      : {
          day: "2-digit",
          month: "short",
          year: "numeric",
        }
  );
}

function statusMeta(status) {
  return (
    STATUS_META[String(status || "").toUpperCase()] || {
      label: String(status || "Unknown").replace(/_/g, " "),
      classes: "border-slate-200 bg-slate-100 text-slate-600",
    }
  );
}

// --------------------------------------------------
// METRIC CARD
// --------------------------------------------------

function Metric({ label, value, note, icon }) {
  return (
    <article className="min-w-0 rounded border border-dkte-border bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">
            {label}
          </p>

          <p className="mt-2 text-2xl font-bold tracking-tight text-dkte-dark tabular-nums">
            {value}
          </p>

          <p className="mt-1 text-[11px] leading-4 text-slate-500">
            {note}
          </p>
        </div>

        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-600">
          {React.createElement(icon, { size: 17 })}
        </span>
      </div>
    </article>
  );
}

// --------------------------------------------------
// DRIVE STATUS
// --------------------------------------------------

function DriveStatus({ status }) {
  const meta = statusMeta(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-semibold ${meta.classes}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {meta.label}
    </span>
  );
}

// --------------------------------------------------
// CREATE DRIVE FORM
// --------------------------------------------------

function DriveForm({ onClose, onCreated }) {
  const [companies, setCompanies] = useState([]);
  const [roles, setRoles] = useState([]);

  const [loadingCompanies, setLoadingCompanies] = useState(true);
  const [loadingRoles, setLoadingRoles] = useState(false);
  const [saving, setSaving] = useState(false);

  const [error, setError] = useState("");

  const [form, setForm] = useState({
    companyId: "",
    jobRoleId: "",
    title: "",
    packageLPA: "",
    driveDate: "",
    applicationDeadline: "",
    status: "UPCOMING",
    venue: "",
    hiringProcess: "",
  });

  // Load companies
  useEffect(() => {
    let active = true;

    getCompaniesApi({
      page: 1,
      limit: 100,
      isActive: "true",
    })
      .then((result) => {
        if (active) {
          setCompanies(rowsFrom(result));
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || "Unable to load companies.");
        }
      })
      .finally(() => {
        if (active) {
          setLoadingCompanies(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  // Load job roles when company changes
  useEffect(() => {
    if (!form.companyId) {
      setRoles([]);
      return;
    }

    let active = true;

    setLoadingRoles(true);

    getCompanyJobRolesApi(form.companyId)
      .then((result) => {
        if (active) {
          setRoles(rowsFrom(result));
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || "Unable to load job roles.");
        }
      })
      .finally(() => {
        if (active) {
          setLoadingRoles(false);
        }
      });

    return () => {
      active = false;
    };
  }, [form.companyId]);

  const update = (field) => (event) => {
    setForm((current) => ({
      ...current,
      [field]: event.target.value,
    }));
  };

  // Submit drive
  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (
      !form.companyId ||
      !form.jobRoleId ||
      !form.title.trim() ||
      !form.packageLPA
    ) {
      setError(
        "Company, job role, drive title and package are required."
      );
      return;
    }

    const packageValue = Number(form.packageLPA);

    if (!Number.isFinite(packageValue) || packageValue <= 0) {
      setError("Enter a valid package greater than zero.");
      return;
    }

    const payload = {
      companyId: Number(form.companyId),
      jobRoleId: Number(form.jobRoleId),
      title: form.title.trim(),
      packageLPA: packageValue,
      status: form.status,

      ...(form.driveDate
        ? {
            driveDate: new Date(form.driveDate).toISOString(),
          }
        : {}),

      ...(form.applicationDeadline
        ? {
            applicationDeadline: new Date(
              form.applicationDeadline
            ).toISOString(),
          }
        : {}),

      ...(form.venue.trim()
        ? { venue: form.venue.trim() }
        : {}),

      ...(form.hiringProcess.trim()
        ? { hiringProcess: form.hiringProcess.trim() }
        : {}),
    };

    setSaving(true);

    try {
      await apiClient("/drives", {
        method: "POST",
        body: payload,
      });

      onCreated();
      onClose();
    } catch (err) {
      setError(err.message || "Unable to create placement drive.");
    } finally {
      setSaving(false);
    }
  };

  const fieldClass =
    "mt-1.5 w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200";

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/40 p-4 sm:items-center"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-drive-title"
        className="my-6 w-full max-w-2xl rounded border border-slate-200 bg-white"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2
              id="new-drive-title"
              className="text-lg font-bold text-dkte-dark"
            >
              Post New Placement Drive
            </h2>

            <p className="mt-0.5 text-xs text-slate-500">
              Create a recruitment drive using an existing company and job role.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4 p-5">
          {error && (
            <div
              role="alert"
              className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
            >
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-semibold text-slate-700">
              Company

              <select
                required
                value={form.companyId}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    companyId: event.target.value,
                    jobRoleId: "",
                  }))
                }
                className={fieldClass}
                disabled={loadingCompanies}
              >
                <option value="">
                  {loadingCompanies
                    ? "Loading companies…"
                    : "Select company"}
                </option>

                {companies.map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Job role

              <select
                required
                value={form.jobRoleId}
                onChange={update("jobRoleId")}
                className={fieldClass}
                disabled={!form.companyId || loadingRoles}
              >
                <option value="">
                  {loadingRoles ? "Loading roles…" : "Select job role"}
                </option>

                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold text-slate-700 sm:col-span-2">
              Drive title

              <input
                required
                value={form.title}
                onChange={update("title")}
                placeholder="e.g. Graduate Engineer Recruitment"
                className={fieldClass}
                maxLength={160}
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Package (LPA)

              <input
                required
                type="number"
                min="0.01"
                step="0.01"
                value={form.packageLPA}
                onChange={update("packageLPA")}
                placeholder="e.g. 6.5"
                className={fieldClass}
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Status

              <select
                value={form.status}
                onChange={update("status")}
                className={fieldClass}
              >
                <option value="UPCOMING">Upcoming</option>
                <option value="ONGOING">Ongoing</option>
              </select>
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Drive date

              <input
                type="datetime-local"
                value={form.driveDate}
                onChange={update("driveDate")}
                className={fieldClass}
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Application deadline

              <input
                type="datetime-local"
                value={form.applicationDeadline}
                onChange={update("applicationDeadline")}
                className={fieldClass}
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Venue

              <input
                value={form.venue}
                onChange={update("venue")}
                placeholder="e.g. CCF-1 Auditorium"
                className={fieldClass}
              />
            </label>

            <label className="text-xs font-semibold text-slate-700">
              Hiring process

              <input
                value={form.hiringProcess}
                onChange={update("hiringProcess")}
                placeholder="e.g. Aptitude, Technical, HR"
                className={fieldClass}
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || loadingCompanies || loadingRoles}
              className="inline-flex items-center gap-2 rounded bg-dkte-gold px-4 py-2 text-xs font-bold text-dkte-dark hover:bg-dkte-gold-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? (
                <LoaderCircle size={14} className="animate-spin" />
              ) : (
                <Plus size={14} />
              )}

              {saving ? "Creating…" : "Create drive"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

// --------------------------------------------------
// DRIVE DETAILS DRAWER
// --------------------------------------------------

function DriveDetails({ drive, onClose, onStatusChange, busy }) {
  if (!drive) return null;

  const status = String(drive.status || "UPCOMING").toUpperCase();

  const nextStatus =
    status === "UPCOMING"
      ? "ONGOING"
      : status === "ONGOING"
        ? "COMPLETED"
        : null;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/30"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="drive-detail-title"
        className="h-full w-full max-w-xl overflow-y-auto border-l border-slate-200 bg-white"
      >
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-slate-200 bg-white px-5 py-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Placement drive #{drive.id}
            </p>

            <h2
              id="drive-detail-title"
              className="mt-1 text-lg font-bold text-dkte-dark"
            >
              {drive.company?.name || drive.companyName || "Company"}
            </h2>

            <p className="mt-1 text-xs text-slate-500">
              {drive.title || drive.jobRole?.title || "Recruitment drive"}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded p-2 text-slate-500 hover:bg-slate-100"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-5 p-5">
          <DriveStatus status={status} />

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded border border-slate-200 p-3">
              <p className="text-[10px] font-semibold uppercase text-slate-500">
                Package
              </p>

              <p className="mt-1 text-lg font-bold tabular-nums text-dkte-dark">
                ₹{Number(drive.packageLPA || 0).toFixed(2)} LPA
              </p>
            </div>

            <div className="rounded border border-slate-200 p-3">
              <p className="text-[10px] font-semibold uppercase text-slate-500">
                Applicants
              </p>

              <p className="mt-1 text-lg font-bold tabular-nums text-dkte-dark">
                {drive.participationsCount ??
                  drive._count?.participations ??
                  "—"}
              </p>
            </div>
          </div>

          <dl className="divide-y divide-slate-200 rounded border border-slate-200">
            {[
              [
                "Job role",
                drive.jobRole?.title || drive.jobRoleTitle || "—",
              ],
              ["Drive date", formatDate(drive.driveDate, true)],
              [
                "Application deadline",
                formatDate(drive.applicationDeadline, true),
              ],
              ["Venue", drive.venue || "Not specified"],
              ["Hiring process", drive.hiringProcess || "Not specified"],
              [
                "Eligible branches",
                (drive.eligibleDepartments || [])
                  .map((item) => item.name || item.code)
                  .join(", ") || "Not specified",
              ],
              [
                "Graduation years",
                (drive.eligibleGraduationYears || []).join(", ") ||
                  "Not specified",
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="grid grid-cols-[125px_1fr] gap-3 px-3 py-3 text-xs"
              >
                <dt className="font-semibold text-slate-500">
                  {label}
                </dt>

                <dd className="break-words text-slate-800">
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          {nextStatus && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onStatusChange(drive.id, nextStatus)}
              className="inline-flex w-full items-center justify-center gap-2 rounded border border-slate-300 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {busy ? (
                <LoaderCircle size={14} className="animate-spin" />
              ) : (
                <Check size={14} />
              )}

              Mark as {nextStatus.toLowerCase()}
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

// --------------------------------------------------
// MAIN TPO DRIVES PAGE
// --------------------------------------------------

export default function TpoDrivesPage() {
  const [drives, setDrives] = useState([]);

  const [pagination, setPagination] = useState({
    page: 1,
    total: 0,
    totalPages: 1,
  });

  const [counts, setCounts] = useState({
    total: 0,
    ongoing: 0,
    upcoming: 0,
    completed: 0,
  });

  const [activeTab, setActiveTab] = useState("ALL");

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const [sortOrder, setSortOrder] = useState("asc");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [showSelectionModal, setShowSelectionModal] = useState(false);

  const [selectedDrive, setSelectedDrive] = useState(null);

  const [detailLoading, setDetailLoading] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);

  const [page, setPage] = useState(1);

  // Load status counts
  const loadCounts = useCallback(async () => {
    const statuses = ["ONGOING", "UPCOMING", "COMPLETED"];

    const results = await Promise.allSettled([
      apiClient("/drives?page=1&limit=1"),
      ...statuses.map((status) =>
        apiClient(`/drives?status=${status}&page=1&limit=1`)
      ),
    ]);

    const next = {
      total: 0,
      ongoing: 0,
      upcoming: 0,
      completed: 0,
    };

    if (results[0].status === "fulfilled") {
      next.total = Number(
        results[0].value?.pagination?.total || 0
      );
    }

    results.slice(1).forEach((result, index) => {
      if (result.status !== "fulfilled") return;

      next[["ongoing", "upcoming", "completed"][index]] =
        Number(result.value?.pagination?.total || 0);
    });

    setCounts(next);
  }, []);

  // Load drives
  const loadDrives = useCallback(
    async ({ quiet = false } = {}) => {
      if (quiet) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setError("");

      try {
        const query = new URLSearchParams({
          page: String(page),
          limit: String(PAGE_SIZE),
          sortBy: "driveDate",
          sortOrder,
        });

        if (activeTab !== "ALL") {
          query.set("status", activeTab);
        }

        if (search) {
          query.set("search", search);
        }

        const [result] = await Promise.all([
          apiClient(`/drives?${query.toString()}`),
          loadCounts(),
        ]);

        const rows = rowsFrom(result);

        setDrives(rows);

        setPagination(
          result?.pagination || {
            page,
            total: rows.length,
            totalPages: 1,
          }
        );
      } catch (err) {
        setError(
          err.message || "Unable to load recruitment drives."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeTab, loadCounts, page, search, sortOrder]
  );

  useEffect(() => {
    loadDrives();
  }, [loadDrives]);

  useEffect(() => {
    setPage(1);
  }, [activeTab, search, sortOrder]);

  // Open drive details
  const openDrive = async (drive) => {
    setDetailLoading(true);

    try {
      const result = await apiClient(`/drives/${drive.id}`);

      setSelectedDrive(result?.data || drive);
    } catch (err) {
      setError(err.message || "Unable to load drive details.");
      setSelectedDrive(drive);
    } finally {
      setDetailLoading(false);
    }
  };

  // Change drive status
  const changeStatus = async (driveId, status) => {
    setStatusBusy(true);

    try {
      const result = await apiClient(
        `/drives/${driveId}/status`,
        {
          method: "PATCH",
          body: { status },
        }
      );

      const updated = result?.data;

      setSelectedDrive((current) =>
        current?.id === driveId
          ? {
              ...current,
              ...(updated || {}),
              status,
            }
          : current
      );

      await loadDrives({ quiet: true });
    } catch (err) {
      setError(err.message || "Unable to update drive status.");
    } finally {
      setStatusBusy(false);
    }
  };

  const handleSearch = (event) => {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  };

  const totalPages = Math.max(
    1,
    Number(pagination.totalPages || 1)
  );

  const visibleStart = pagination.total
    ? (page - 1) * PAGE_SIZE + 1
    : 0;

  const visibleEnd = Math.min(
    page * PAGE_SIZE,
    Number(pagination.total || drives.length)
  );

  const thisWeekCount = useMemo(() => {
    const now = new Date();
    const end = new Date(now);

    end.setDate(now.getDate() + 7);

    return drives.filter((drive) => {
      if (!drive.driveDate) return false;

      const date = new Date(drive.driveDate);

      return date >= now && date <= end;
    }).length;
  }, [drives]);

  return (
    <main className="min-w-0 flex-1 bg-dkte-canvas">
      {/* HEADER */}
      <header className="sticky top-0 z-20 flex min-h-16 flex-wrap items-center justify-between gap-3 border-b border-dkte-border bg-white px-4 py-3 sm:px-6 lg:px-8">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            DKTE Placement Console
            <span className="px-1 text-slate-300">•</span>
            Placement Season
          </p>

          <h1 className="mt-0.5 text-lg font-bold tracking-tight text-dkte-dark">
            Recruitment Drives
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSelectionModal(true)}
            disabled={loading || drives.length === 0}
            className="rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Preview &amp; record selections
          </button>

          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded bg-dkte-gold px-3.5 py-2 text-xs font-bold text-dkte-dark hover:bg-dkte-gold-hover"
          >
            <Plus size={15} />
            Post New Drive
          </button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6 lg:p-8">
        {/* DESCRIPTION AND REFRESH */}
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <p className="max-w-2xl text-sm text-slate-600">
              Manage campus recruitment schedules, shortlists, and student application pipelines.
            </p>

            <div className="mt-2 flex items-center gap-2 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Live drive records
              </span>

              <span>·</span>
              <span>Updated from placement records</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadDrives({ quiet: true })}
            disabled={refreshing || loading}
            className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={13}
              className={refreshing ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {/* ERROR */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700"
          >
            <CircleAlert size={15} className="mt-0.5 shrink-0" />

            <span className="flex-1">{error}</span>

            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* METRICS */}
        <section
          aria-label="Drive summary"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          <Metric
            label="Total Drives"
            value={counts.total}
            note="All active lifecycle records"
            icon={BriefcaseBusiness}
          />

          <Metric
            label="Active Now"
            value={counts.ongoing}
            note="Recruitment currently in progress"
            icon={Activity}
          />

          <Metric
            label="Upcoming Drives"
            value={counts.upcoming}
            note="Scheduled recruitment activity"
            icon={CalendarDays}
          />

          <Metric
            label="This Week"
            value={thisWeekCount}
            note="Scheduled in the next seven days on this page"
            icon={Clock3}
          />
        </section>

        {/* DRIVES TABLE */}
        <section className="overflow-hidden rounded border border-dkte-border bg-white">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-4 pt-3 sm:px-5">
            {/* STATUS TABS */}
            <div
              className="flex flex-wrap items-center gap-x-5 gap-y-1"
              role="tablist"
              aria-label="Filter drives by status"
            >
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`border-b-2 px-1 pb-3 pt-1 text-xs font-semibold transition-colors ${
                    activeTab === tab.id
                      ? "border-dkte-gold text-dkte-dark"
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {tab.label}

                  <span className="ml-1.5 tabular-nums text-slate-400">
                    (
                    {tab.id === "ONGOING"
                      ? counts.ongoing
                      : tab.id === "UPCOMING"
                        ? counts.upcoming
                        : tab.id === "COMPLETED"
                          ? counts.completed
                          : counts.total}
                    )
                  </span>
                </button>
              ))}
            </div>

            {/* SEARCH AND SORT */}
            <form
              onSubmit={handleSearch}
              className="flex flex-col gap-2 pb-4 sm:flex-row sm:items-center"
            >
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">Search drives</span>

                <Search
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  value={searchInput}
                  onChange={(event) =>
                    setSearchInput(event.target.value)
                  }
                  placeholder="Search by company, role, venue or drive title"
                  className="h-9 w-full rounded border border-slate-300 bg-white pl-9 pr-3 text-xs outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                />
              </label>

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={!searchInput.trim() && !search}
                  className="rounded bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Search
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setSearch("");
                    setPage(1);
                  }}
                  disabled={!searchInput && !search}
                  className="rounded border border-slate-300 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Clear
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setSortOrder((current) =>
                      current === "asc" ? "desc" : "asc"
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  <ArrowUpDown size={13} />
                  Date {sortOrder === "asc" ? "↑" : "↓"}
                </button>
              </div>
            </form>
          </div>

          {/* LOADING */}
          {loading ? (
            <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-slate-500">
              <LoaderCircle size={18} className="animate-spin" />
              Loading recruitment drives…
            </div>
          ) : drives.length === 0 ? (
            /* EMPTY STATE */
            <div className="flex min-h-64 flex-col items-center justify-center px-5 text-center">
              <span className="flex h-11 w-11 items-center justify-center rounded border border-slate-200 bg-slate-50 text-slate-500">
                <BriefcaseBusiness size={20} />
              </span>

              <h3 className="mt-3 text-sm font-bold text-slate-800">
                No recruitment drives found
              </h3>

              <p className="mt-1 max-w-sm text-xs text-slate-500">
                Try another search or status filter, or create a new placement drive.
              </p>

              <button
                type="button"
                onClick={() => setShowCreate(true)}
                className="mt-4 inline-flex items-center gap-2 rounded bg-dkte-gold px-3 py-2 text-xs font-bold text-dkte-dark hover:bg-dkte-gold-hover"
              >
                <Plus size={14} />
                Post New Drive
              </button>
            </div>
          ) : (
            <>
              {/* TABLE */}
              <div className="overflow-x-auto">
                <table className="w-full min-w-[980px] border-collapse text-left">
                  <thead className="bg-slate-50">
                    <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-3 sm:px-5">Company &amp; role</th>
                      <th className="px-4 py-3">Drive date &amp; venue</th>
                      <th className="px-4 py-3">Compensation</th>
                      <th className="px-4 py-3">Recruitment stage</th>
                      <th className="px-4 py-3">Student pool</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {drives.map((drive) => (
                      <tr
                        key={drive.id}
                        className="align-middle hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-3.5 sm:px-5">
                          <div className="flex items-start gap-3">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-slate-200 bg-slate-50 text-[10px] font-bold text-slate-700">
                              {(drive.company?.name ||
                                drive.companyName ||
                                "CO")
                                .split(/\s+/)
                                .slice(0, 2)
                                .map((part) => part[0])
                                .join("")
                                .toUpperCase()}
                            </span>

                            <div className="min-w-0">
                              <p className="max-w-[230px] truncate text-xs font-bold text-dkte-dark">
                                {drive.company?.name ||
                                  drive.companyName ||
                                  "Company"}
                              </p>

                              <p className="mt-1 max-w-[230px] truncate text-[11px] text-slate-600">
                                {drive.jobRole?.title ||
                                  drive.jobRoleTitle ||
                                  drive.title ||
                                  "Role not specified"}
                              </p>

                              <p className="mt-1 text-[10px] text-slate-400">
                                {(drive.eligibleDepartments || [])
                                  .map((item) => item.code || item.name)
                                  .join(", ") ||
                                  "Branch criteria not specified"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="whitespace-nowrap text-xs font-semibold tabular-nums text-slate-800">
                            {formatDate(drive.driveDate)}
                          </p>

                          <p className="mt-1 max-w-[180px] truncate text-[10px] text-slate-500">
                            {drive.venue || "Venue not announced"}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="whitespace-nowrap text-xs font-bold tabular-nums text-slate-800">
                            ₹{Number(drive.packageLPA || 0).toFixed(2)} LPA
                          </p>

                          <p className="mt-1 text-[10px] text-slate-500">
                            Package
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          <DriveStatus status={drive.status} />
                        </td>

                        <td className="px-4 py-3.5">
                          <p className="text-xs font-semibold tabular-nums text-slate-800">
                            {drive.participationsCount ??
                              drive._count?.participations ??
                              "—"}

                            <span className="font-normal text-slate-500">
                              {" "}applicants
                            </span>
                          </p>

                          <p className="mt-1 text-[10px] text-slate-500">
                            {drive.selectionsCount ??
                              drive._count?.selections ??
                              0}{" "}
                            selected
                          </p>
                        </td>

                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => openDrive(drive)}
                            className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-2.5 py-1.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Eye size={12} />
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION */}
              <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-[11px] text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                <span>
                  Showing{" "}
                  <strong className="font-semibold text-slate-700 tabular-nums">
                    {visibleStart}–{visibleEnd}
                  </strong>{" "}
                  of{" "}
                  <strong className="font-semibold text-slate-700 tabular-nums">
                    {pagination.total || drives.length}
                  </strong>{" "}
                  drives
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPage((current) => Math.max(1, current - 1))
                    }
                    disabled={page <= 1}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft size={13} />
                    Previous
                  </button>

                  <span className="tabular-nums">
                    Page {page} of {totalPages}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      setPage((current) =>
                        Math.min(totalPages, current + 1)
                      )
                    }
                    disabled={page >= totalPages}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Next
                    <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {/* CREATE DRIVE MODAL */}
      {showCreate && (
        <DriveForm
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setPage(1);
            setActiveTab("ALL");
            setSearch("");
            setSearchInput("");
            loadDrives({ quiet: true });
          }}
        />
      )}

      {/* BULK SELECTION MODAL */}
      {showSelectionModal && (
        <BulkPrnPasteModal
          isOpen
          onClose={() => setShowSelectionModal(false)}
          drives={drives}
          onSaved={() => loadDrives({ quiet: true })}
        />
      )}

      {/* DRIVE DETAILS */}
      {selectedDrive && (
        <DriveDetails
          drive={selectedDrive}
          onClose={() => setSelectedDrive(null)}
          onStatusChange={changeStatus}
          busy={statusBusy}
        />
      )}

      {/* DETAILS LOADER */}
      {detailLoading && (
        <div className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-2 rounded border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
          <LoaderCircle size={14} className="animate-spin" />
          Loading drive details…
        </div>
      )}
    </main>
  );
}
