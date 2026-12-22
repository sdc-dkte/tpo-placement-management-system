import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  FileSpreadsheet,
  FileText,
  LoaderCircle,
  RotateCcw,
  Search,
  ShieldAlert,
} from "lucide-react";

import { useAuth } from "../../../context/useAuth";
import {
  getDepartmentsApi,
  getCompaniesApi,
  getReportsApi,
  downloadReportPdfApi,
  downloadReportExcelApi,
} from "../../../api/reports";
import { extractApiErrorMessage } from "./analyticsUtils";

const INITIAL_FILTERS = {
  search: "",
  department: "ALL",
  batch: "ALL",
  company: "ALL",
  placementStatus: "ALL",
};

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

const TABLE_COLUMNS = [
  { key: "name", label: "Name" },
  { key: "PRN", label: "PRN" },
  { key: "department", label: "Department" },
  { key: "batch", label: "Batch" },
  { key: "placementStatus", label: "Status" },
  { key: "company", label: "Company" },
  { key: "packageLPA", label: "Package" },
  { key: "offerStatus", label: "Offer" },
];

const DEFAULT_VISIBLE_COLUMNS = TABLE_COLUMNS.map((column) => column.key);

const TEMPLATES = [
  {
    id: "department",
    title: "Department Placed Dossier",
    description: "Placed students from a selected department.",
    filters: {
      placementStatus: "PLACED",
    },
  },
  {
    id: "season",
    title: "Season Placement Sheet",
    description: "Placed students from a selected batch.",
    filters: {
      placementStatus: "PLACED",
    },
  },
  {
    id: "company",
    title: "Company Hires List",
    description: "Students associated with a selected company.",
    filters: {
      placementStatus: "ALL",
    },
  },
  {
    id: "unplaced",
    title: "Unplaced Watchlist",
    description: "Students currently marked as not placed.",
    filters: {
      placementStatus: "NOT_PLACED",
    },
  },
];

function isValidAcademicBatch(batch) {
  if (!batch || batch === "ALL") {
    return true;
  }

  if (!/^\d{4}-\d{2}$/.test(batch)) {
    return false;
  }

  const [startYear, endYear] = batch.split("-").map(Number);

  return endYear === (startYear + 1) % 100;
}

function formatPackage(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  const amount = Number(value);

  return Number.isFinite(amount)
    ? `₹${amount.toFixed(2)} LPA`
    : "—";
}

function compareValues(aValue, bValue, key, direction) {
  const aEmpty = aValue === null || aValue === undefined || aValue === "";
  const bEmpty = bValue === null || bValue === undefined || bValue === "";

  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  let result = 0;
  if (key === "packageLPA") {
    result = Number(aValue) - Number(bValue);
  } else {
    result = String(aValue).localeCompare(String(bValue), undefined, {
      numeric: true,
      sensitivity: "base",
    });
  }

  return direction === "asc" ? result : -result;
}

export default function ReportBuilderTab() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [batchInput, setBatchInput] = useState("");

  const [departments, setDepartments] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [students, setStudents] = useState([]);

  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    totalPages: 0,
    limit: 10,
  });

  const [loading, setLoading] = useState(true);
  const [lookupLoading, setLookupLoading] = useState(true);

  const [error, setError] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [accessDeniedError, setAccessDeniedError] = useState("");

  const [exporting, setExporting] = useState("");
  const [selectedTemplate, setSelectedTemplate] = useState("");

  const [visibleColumns, setVisibleColumns] = useState(DEFAULT_VISIBLE_COLUMNS);
  const [isColumnMenuOpen, setIsColumnMenuOpen] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });

  const requestId = useRef(0);
  const columnMenuRef = useRef(null);

  const handleHttpError = useCallback(
    async (err) => {
      const status = err?.status;
      if (status === 401) {
        if (logout) {
          await logout().catch(() => {});
        }
        navigate("/login", { replace: true });
        return "AUTH_REDIRECT";
      }
      if (status === 403) {
        setAccessDeniedError(
          extractApiErrorMessage(
            err,
            "Access restricted to TPO Admin / Staff accounts."
          )
        );
        return "FORBIDDEN";
      }
      return "OTHER";
    },
    [logout, navigate]
  );

  const isBatchValid = isValidAcademicBatch(filters.batch);

  const isDepartmentTemplateIncomplete =
    selectedTemplate === "department" && filters.department === "ALL";

  const isSeasonTemplateIncomplete =
    selectedTemplate === "season" &&
    (filters.batch === "ALL" || !isBatchValid);

  const isCompanyTemplateIncomplete =
    selectedTemplate === "company" && filters.company === "ALL";

  const isTemplateIncomplete =
    isDepartmentTemplateIncomplete ||
    isSeasonTemplateIncomplete ||
    isCompanyTemplateIncomplete;

  const templateMessage = isDepartmentTemplateIncomplete
    ? "Please select a department to complete the Department Placed Dossier."
    : isSeasonTemplateIncomplete && filters.batch === "ALL"
      ? "Please enter an academic batch in YYYY-YY format (e.g. 2026-27) to complete the Season Placement Sheet."
      : isCompanyTemplateIncomplete
        ? "Please select a company to complete the Company Hires List."
        : "";

  const updateFilter = (key, value) => {
    setFilters((previous) => ({
      ...previous,
      [key]: value,
    }));

    setPagination((previous) => ({
      ...previous,
      page: 1,
    }));

    setError("");
  };

  const handleBatchChange = (event) => {
    const rawValue = event.target.value;
    setBatchInput(rawValue);
    updateFilter("batch", rawValue.trim() || "ALL");
  };

  const applyTemplate = (template) => {
    setSelectedTemplate(template.id);
    setBatchInput("");

    setFilters({
      ...INITIAL_FILTERS,
      ...template.filters,
    });

    setPagination((previous) => ({
      ...previous,
      page: 1,
    }));

    setError("");
  };

  const resetFilters = () => {
    setBatchInput("");
    setFilters({ ...INITIAL_FILTERS });
    setSelectedTemplate("");

    setPagination((previous) => ({
      ...previous,
      page: 1,
    }));

    setError("");
  };

  const toggleColumn = (columnKey) => {
    setVisibleColumns((previous) => {
      if (previous.includes(columnKey)) {
        if (previous.length <= 1) return previous;
        return previous.filter((item) => item !== columnKey);
      }

      return TABLE_COLUMNS.filter(
        (column) => column.key === columnKey || previous.includes(column.key)
      ).map((column) => column.key);
    });
  };

  const handleSort = (columnKey) => {
    setSortConfig((previous) => {
      if (previous.key !== columnKey) {
        return { key: columnKey, direction: "asc" };
      }
      if (previous.direction === "asc") {
        return { key: columnKey, direction: "desc" };
      }
      return { key: null, direction: "asc" };
    });
  };

  useEffect(() => {
    if (!isColumnMenuOpen) return undefined;

    const handlePointerDown = (event) => {
      if (
        columnMenuRef.current &&
        !columnMenuRef.current.contains(event.target)
      ) {
        setIsColumnMenuOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsColumnMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isColumnMenuOpen]);

  useEffect(() => {
    let active = true;

    async function loadFilterOptions() {
      setLookupLoading(true);
      setLookupError("");

      try {
        const [departmentResponse, companyResponse] = await Promise.all([
          getDepartmentsApi(),
          getCompaniesApi(),
        ]);

        if (!active) return;

        setDepartments(
          Array.isArray(departmentResponse?.data)
            ? departmentResponse.data
            : []
        );

        setCompanies(
          Array.isArray(companyResponse?.data) ? companyResponse.data : []
        );
      } catch (err) {
        if (!active) return;
        const handled = await handleHttpError(err);
        if (handled === "AUTH_REDIRECT" || handled === "FORBIDDEN") return;
        setLookupError(extractApiErrorMessage(err));
      } finally {
        if (active) {
          setLookupLoading(false);
        }
      }
    }

    loadFilterOptions();

    return () => {
      active = false;
    };
  }, [handleHttpError]);

  useEffect(() => {
    const currentRequestId = ++requestId.current;

    if (!isValidAcademicBatch(filters.batch)) {
      setLoading(false);
      setStudents([]);
      setError("");

      setPagination((previous) => ({
        ...previous,
        total: 0,
        totalPages: 0,
      }));

      return undefined;
    }

    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError("");

      try {
        const response = await getReportsApi({
          ...filters,
          page: pagination.page,
          limit: pagination.limit,
        });

        if (currentRequestId !== requestId.current) return;

        setStudents(Array.isArray(response?.data) ? response.data : []);

        setPagination((previous) => ({
          ...previous,
          page: response?.page ?? previous.page,
          total: response?.total ?? 0,
          totalPages: response?.totalPages ?? 0,
          limit: response?.limit ?? previous.limit,
        }));
      } catch (err) {
        if (currentRequestId !== requestId.current) return;

        const handled = await handleHttpError(err);
        if (handled === "AUTH_REDIRECT" || handled === "FORBIDDEN") return;

        setStudents([]);

        setPagination((previous) => ({
          ...previous,
          total: 0,
          totalPages: 0,
        }));

        setError(extractApiErrorMessage(err));
      } finally {
        if (currentRequestId === requestId.current) {
          setLoading(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
    };
  }, [filters, pagination.page, pagination.limit, handleHttpError]);

  const handleExport = async (format) => {
    if (!isBatchValid) {
      return;
    }

    if (isTemplateIncomplete) {
      setError(templateMessage);
      return;
    }

    setExporting(format);
    setError("");

    try {
      if (format === "pdf") {
        await downloadReportPdfApi(filters);
      } else if (format === "excel") {
        await downloadReportExcelApi(filters);
      }
    } catch (err) {
      const handled = await handleHttpError(err);
      if (handled === "AUTH_REDIRECT" || handled === "FORBIDDEN") return;
      setError(extractApiErrorMessage(err));
    } finally {
      setExporting("");
    }
  };

  const activeColumns = useMemo(
    () =>
      TABLE_COLUMNS.filter((column) => visibleColumns.includes(column.key)),
    [visibleColumns]
  );

  const sortedStudents = useMemo(() => {
    if (!sortConfig.key) return students;
    return [...students].sort((a, b) =>
      compareValues(
        a?.[sortConfig.key],
        b?.[sortConfig.key],
        sortConfig.key,
        sortConfig.direction
      )
    );
  }, [students, sortConfig]);

  const activeFilters = Object.entries(filters).filter(
    ([key, value]) => key !== "search" && value !== "ALL"
  );

  const filterLabels = {
    department: "Department",
    batch: "Batch",
    company: "Company",
    placementStatus: "Status",
  };

  if (accessDeniedError) {
    return (
      <section className="bg-white border border-red-200 rounded p-6 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-bold text-[#111827]">
            TPO Access Required
          </h2>
          <p className="text-xs text-gray-600 mt-1">{accessDeniedError}</p>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded border border-gray-200 bg-slate-50">
            <FileSpreadsheet className="h-5 w-5 text-[#111827]" />
          </div>

          <div>
            <h2 className="text-base font-bold tracking-tight text-[#111827]">
              Report Builder &amp; Exports
            </h2>

            <p className="mt-1 text-xs text-gray-600">
              Create placement reports, preview matching students, and export your results.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleExport("pdf")}
            disabled={
              Boolean(exporting) ||
              isTemplateIncomplete ||
              !isBatchValid
            }
            className="inline-flex items-center gap-2 rounded border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting === "pdf" ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <FileText className="h-4 w-4" />
            )}

            Export PDF
          </button>

          <button
            type="button"
            onClick={() => handleExport("excel")}
            disabled={
              Boolean(exporting) ||
              isTemplateIncomplete ||
              !isBatchValid
            }
            className="inline-flex items-center gap-2 rounded border border-[#E5E7EB] bg-[#FECC00] px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting === "excel" ? (
              <LoaderCircle className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}

            Export Excel
          </button>
        </div>
      </div>

      {/* Quick Report Templates */}
      <div className="rounded border border-[#E5E7EB] bg-white p-4">
        <div className="mb-3">
          <h2 className="text-sm font-bold text-[#111827]">
            Quick Report Templates
          </h2>

          <p className="mt-1 text-xs text-gray-500">
            Select a template to apply its default filters. You can customize them below.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {TEMPLATES.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => applyTemplate(template)}
              aria-pressed={selectedTemplate === template.id}
              className={`rounded border p-3 text-left transition hover:border-gray-400 hover:bg-slate-50 ${
                selectedTemplate === template.id
                  ? "border-gray-900 bg-slate-100"
                  : "border-[#E5E7EB] bg-[#F8FAFC]"
              }`}
            >
              <p className="text-xs font-bold text-[#111827]">
                {template.title}
              </p>

              <p className="hidden sm:block mt-1 text-xs leading-5 text-gray-600">
                {template.description}
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Template Validation Message */}
      {templateMessage && (
        <div
          className="rounded border border-yellow-300 bg-yellow-50 p-3 text-xs text-yellow-800"
          role="status"
        >
          {templateMessage}
        </div>
      )}

      {/* Filters */}
      <div className="rounded border border-[#E5E7EB] bg-white p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#111827]">
              Report Filters
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              Preview updates automatically when you change a filter.
            </p>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-[#111827]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset filters
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
          {/* Search */}
          <label className="col-span-2 xl:col-span-1 min-w-0">
            <span className="mb-1.5 block text-xs font-semibold text-gray-700">
              Search students
            </span>

            <div className="flex items-center rounded border border-[#D1D5DB] px-3 focus-within:border-[#111827]">
              <Search className="h-4 w-4 shrink-0 text-gray-400" />

              <input
                type="text"
                value={filters.search}
                onChange={(event) =>
                  updateFilter("search", event.target.value)
                }
                placeholder="Name, PRN or company"
                className="w-full border-0 px-2 py-2 text-xs text-[#111827] outline-none"
              />
            </div>
          </label>

          {/* Department */}
          <label className="min-w-0">
            <span className="mb-1.5 block text-xs font-semibold text-gray-700">
              Department
            </span>

            <select
              value={filters.department}
              onChange={(event) =>
                updateFilter("department", event.target.value)
              }
              disabled={lookupLoading}
              className="w-full rounded border border-[#D1D5DB] bg-white px-2 py-2 text-xs outline-none focus:border-[#111827]"
            >
              <option value="ALL">All departments</option>

              {departments.map((department) => (
                <option key={department.id} value={department.name}>
                  {department.name}
                </option>
              ))}
            </select>
          </label>

          {/* Batch */}
          <label className="min-w-0">
            <span className="mb-1.5 block text-xs font-semibold text-gray-700">
              Batch
            </span>

            <input
              type="text"
              value={batchInput}
              onChange={handleBatchChange}
              onBlur={() => setBatchInput((previous) => previous.trim())}
              placeholder="e.g. 2026-27"
              aria-invalid={!isBatchValid}
              aria-describedby={!isBatchValid ? "batch-error" : undefined}
              className={`w-full rounded border px-3 py-2 text-xs outline-none ${
                !isBatchValid
                  ? "border-red-400 focus:border-red-500"
                  : "border-[#D1D5DB] focus:border-[#111827]"
              }`}
            />

            {!isBatchValid && (
              <span
                id="batch-error"
                className="mt-1 block text-[11px] text-red-600"
              >
                Enter a valid batch in YYYY-YY format, e.g. 2026-27.
              </span>
            )}
          </label>

          {/* Company */}
          <label className="min-w-0">
            <span className="mb-1.5 block text-xs font-semibold text-gray-700">
              Company
            </span>

            <select
              value={filters.company}
              onChange={(event) =>
                updateFilter("company", event.target.value)
              }
              disabled={lookupLoading}
              className="w-full rounded border border-[#D1D5DB] bg-white px-2 py-2 text-xs outline-none focus:border-[#111827]"
            >
              <option value="ALL">All companies</option>

              {companies.map((company) => (
                <option key={company.id} value={company.name}>
                  {company.name}
                </option>
              ))}
            </select>
          </label>

          {/* Placement Status */}
          <label className="min-w-0">
            <span className="mb-1.5 block text-xs font-semibold text-gray-700">
              Placement status
            </span>

            <select
              value={filters.placementStatus}
              onChange={(event) =>
                updateFilter("placementStatus", event.target.value)
              }
              className="w-full rounded border border-[#D1D5DB] bg-white px-2 py-2 text-xs outline-none focus:border-[#111827]"
            >
              <option value="ALL">All statuses</option>
              <option value="PLACED">Placed</option>
              <option value="NOT_PLACED">Not placed</option>
            </select>
          </label>
        </div>

        {lookupError && (
          <p className="mt-3 text-xs text-red-600">
            Could not load department/company options: {lookupError}
          </p>
        )}
      </div>

      {/* Student Report Preview */}
      <div className="rounded border border-[#E5E7EB] bg-white">
        {/* Preview Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] p-4">
          <div>
            <h2 className="text-sm font-bold text-[#111827]">
              Student Report Preview
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              {loading
                ? "Updating results..."
                : `${pagination.total} matching records`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Column Selector */}
            <div className="relative" ref={columnMenuRef}>
              <button
                type="button"
                onClick={() => setIsColumnMenuOpen((previous) => !previous)}
                aria-expanded={isColumnMenuOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1.5 rounded border border-[#E5E7EB] bg-white px-2.5 py-1 text-xs font-semibold text-[#111827] hover:bg-gray-50 cursor-pointer"
              >
                <Columns3 className="h-3.5 w-3.5 text-gray-600" />
                <span>
                  Columns ({activeColumns.length}/{TABLE_COLUMNS.length})
                </span>
              </button>

              {isColumnMenuOpen && (
                <div
                  role="menu"
                  aria-label="Toggle table columns"
                  className="absolute left-0 sm:left-auto sm:right-0 z-30 mt-1.5 w-52 rounded border border-[#E5E7EB] bg-white p-2 shadow-lg"
                >
                  <div className="flex items-center justify-between border-b border-gray-100 pb-1.5 mb-1.5 px-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
                      Visible Columns
                    </span>
                    {visibleColumns.length < TABLE_COLUMNS.length && (
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleColumns(DEFAULT_VISIBLE_COLUMNS)
                        }
                        className="text-[11px] font-semibold text-[#111827] hover:underline cursor-pointer"
                      >
                        Show all
                      </button>
                    )}
                  </div>

                  <div className="space-y-0.5">
                    {TABLE_COLUMNS.map((column) => {
                      const isChecked = visibleColumns.includes(column.key);
                      const isLastRemaining =
                        isChecked && visibleColumns.length <= 1;

                      return (
                        <button
                          key={column.key}
                          type="button"
                          role="menuitemcheckbox"
                          aria-checked={isChecked}
                          disabled={isLastRemaining}
                          onClick={() => toggleColumn(column.key)}
                          className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left text-xs text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                        >
                          <span>{column.label}</span>
                          <span
                            className={`flex h-4 w-4 items-center justify-center rounded border ${
                              isChecked
                                ? "border-[#111827] bg-[#111827] text-white"
                                : "border-gray-300 bg-white"
                            }`}
                          >
                            {isChecked && <Check className="h-3 w-3" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <span className="rounded border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-gray-700 tabular-nums">
              {pagination.total} Records
            </span>
          </div>
        </div>

        {/* Applied Filters */}
        {activeFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[#E5E7EB] px-4 py-3">
            <span className="text-xs font-semibold text-gray-500">
              Applied filters:
            </span>

            {activeFilters.map(([key, value]) => (
              <span
                key={key}
                className="rounded border border-[#E5E7EB] bg-[#F8FAFC] px-2 py-1 text-xs text-gray-700"
              >
                {filterLabels[key]}: {value}
              </span>
            ))}
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div
            className="m-4 rounded border border-red-200 bg-red-50 p-3 text-xs text-red-700"
            role="alert"
          >
            {error}
          </div>
        )}

        {/* Preview Table */}
        <div className="relative overflow-x-auto">
          {loading && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70">
              <div className="flex items-center gap-2 text-xs font-medium text-gray-600">
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Loading report...
              </div>
            </div>
          )}

          <table
            className={`w-full border-collapse text-left text-xs ${
              activeColumns.length > 5 ? "min-w-[920px]" : "min-w-full"
            }`}
          >
            <thead className="bg-[#F8FAFC] text-gray-600">
              <tr>
                <th className="border-b border-[#E5E7EB] px-3 py-3 font-semibold">
                  #
                </th>

                {activeColumns.map((column) => {
                  const isSorted = sortConfig.key === column.key;
                  const ariaSort = isSorted
                    ? sortConfig.direction === "asc"
                      ? "ascending"
                      : "descending"
                    : "none";

                  return (
                    <th
                      key={column.key}
                      aria-sort={ariaSort}
                      className="border-b border-[#E5E7EB] px-3 py-3 font-semibold"
                    >
                      <button
                        type="button"
                        onClick={() => handleSort(column.key)}
                        className="inline-flex items-center gap-1 font-semibold text-gray-600 hover:text-[#111827] cursor-pointer"
                      >
                        <span>{column.label}</span>
                        {isSorted ? (
                          sortConfig.direction === "asc" ? (
                            <ArrowUp className="h-3.5 w-3.5 text-[#111827]" />
                          ) : (
                            <ArrowDown className="h-3.5 w-3.5 text-[#111827]" />
                          )
                        ) : (
                          <ArrowUpDown className="h-3 w-3 text-gray-400" />
                        )}
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody>
              {!loading && sortedStudents.length === 0 && !error && (
                <tr>
                  <td
                    colSpan={activeColumns.length + 1}
                    className="px-4 py-10 text-center text-gray-500"
                  >
                    {!isBatchValid
                      ? "Enter a valid academic batch (YYYY-YY) to preview matching records."
                      : "No student records match the selected filters."}
                  </td>
                </tr>
              )}

              {sortedStudents.map((student, index) => (
                <tr
                  key={student.id || student.PRN}
                  className="border-b border-[#E5E7EB] last:border-0 hover:bg-gray-50"
                >
                  <td className="px-3 py-3 text-gray-500 tabular-nums">
                    {(pagination.page - 1) * pagination.limit + index + 1}
                  </td>

                  {activeColumns.map((column) => {
                    switch (column.key) {
                      case "name":
                        return (
                          <td
                            key={column.key}
                            className="px-3 py-3 font-semibold text-[#111827]"
                          >
                            {student.name || "—"}
                          </td>
                        );
                      case "PRN":
                        return (
                          <td
                            key={column.key}
                            className="px-3 py-3 text-gray-700 tabular-nums"
                          >
                            {student.PRN || "—"}
                          </td>
                        );
                      case "department":
                        return (
                          <td key={column.key} className="px-3 py-3 text-gray-700">
                            {student.department || "—"}
                          </td>
                        );
                      case "batch":
                        return (
                          <td
                            key={column.key}
                            className="px-3 py-3 text-gray-700 tabular-nums"
                          >
                            {student.batch || "—"}
                          </td>
                        );
                      case "placementStatus":
                        return (
                          <td key={column.key} className="px-3 py-3">
                            <span
                              className={`rounded px-2 py-1 text-[11px] font-semibold ${
                                student.placementStatus === "PLACED"
                                  ? "bg-green-50 text-green-700"
                                  : "bg-orange-50 text-orange-700"
                              }`}
                            >
                              {student.placementStatus === "PLACED"
                                ? "Placed"
                                : "Not placed"}
                            </span>
                          </td>
                        );
                      case "company":
                        return (
                          <td key={column.key} className="px-3 py-3 text-gray-700">
                            {student.company || "—"}
                          </td>
                        );
                      case "packageLPA":
                        return (
                          <td
                            key={column.key}
                            className="px-3 py-3 text-gray-700 tabular-nums"
                          >
                            {formatPackage(student.packageLPA)}
                          </td>
                        );
                      case "offerStatus":
                        return (
                          <td key={column.key} className="px-3 py-3 text-gray-700">
                            {student.offerStatus || "—"}
                          </td>
                        );
                      default:
                        return null;
                    }
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-xs text-gray-500 tabular-nums">
              Page {pagination.page} of {Math.max(pagination.totalPages, 1)}
            </p>

            <label className="inline-flex items-center gap-1.5 text-xs text-gray-600">
              <span>Rows</span>
              <select
                aria-label="Rows per page"
                value={pagination.limit}
                onChange={(event) =>
                  setPagination((previous) => ({
                    ...previous,
                    limit: Number(event.target.value),
                    page: 1,
                  }))
                }
                disabled={loading}
                className="rounded border border-[#D1D5DB] bg-white px-2 py-1 text-xs font-semibold text-gray-700 outline-none focus:border-[#111827]"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setPagination((previous) => ({
                  ...previous,
                  page: Math.max(1, previous.page - 1),
                }))
              }
              disabled={loading || pagination.page <= 1}
              className="inline-flex items-center gap-1 rounded border border-[#D1D5DB] px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </button>

            <button
              type="button"
              onClick={() =>
                setPagination((previous) => ({
                  ...previous,
                  page: Math.min(
                    pagination.totalPages,
                    previous.page + 1
                  ),
                }))
              }
              disabled={
                loading ||
                pagination.totalPages === 0 ||
                pagination.page >= pagination.totalPages
              }
              className="inline-flex items-center gap-1 rounded border border-[#D1D5DB] px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
