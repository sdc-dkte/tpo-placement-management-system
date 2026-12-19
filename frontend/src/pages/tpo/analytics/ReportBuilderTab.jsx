
import React, { useEffect, useRef, useState } from "react";
import {
  Download,
  FileSpreadsheet,
  FileText,
  Search,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  LoaderCircle,
} from "lucide-react";

import {
  getDepartmentsApi,
  getCompaniesApi,
  getReportsApi,
  downloadReportPdfApi,
  downloadReportExcelApi,
} from "../../../api/reports";

const INITIAL_FILTERS = {
  search: "",
  department: "ALL",
  batch: "ALL",
  company: "ALL",
  placementStatus: "ALL",
};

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

/**
 * Validate academic batch format.
 * Expected format: YYYY-YY
 * Example: 2026-27
 */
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

function getErrorMessage(error) {
  return error?.message || "Something went wrong. Please try again.";
}

export default function ReportBuilderTab() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);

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

  const [exporting, setExporting] = useState("");

  const [selectedTemplate, setSelectedTemplate] = useState("");

  // Prevents outdated requests from replacing newer results.
  const requestId = useRef(0);

  const isBatchValid = isValidAcademicBatch(filters.batch);

  const isDepartmentTemplateIncomplete =
    selectedTemplate === "department" &&
    filters.department === "ALL";

  const isSeasonTemplateIncomplete =
    selectedTemplate === "season" &&
    !isBatchValid;

  const templateMessage = isDepartmentTemplateIncomplete
    ? "Please select a department to complete the Department Placed Dossier."
    : isSeasonTemplateIncomplete
      ? "Please enter a valid academic batch in YYYY-YY format, such as 2026-27."
      : !isBatchValid
        ? "Please enter a valid academic batch in YYYY-YY format, such as 2026-27."
        : "";

  const isTemplateIncomplete =
    isDepartmentTemplateIncomplete || isSeasonTemplateIncomplete;

  // Update an individual filter and reset pagination.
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

  // Apply a report template while preserving existing selections.
  const applyTemplate = (template) => {
    setSelectedTemplate(template.id);

    setFilters((previous) => ({
      ...previous,
      ...template.filters,
    }));

    setPagination((previous) => ({
      ...previous,
      page: 1,
    }));

    setError("");
  };

  // Reset all filters and the selected template.
  const resetFilters = () => {
    setFilters({ ...INITIAL_FILTERS });
    setSelectedTemplate("");

    setPagination((previous) => ({
      ...previous,
      page: 1,
    }));

    setError("");
  };

  // Load department and company filter options.
  useEffect(() => {
    let active = true;

    async function loadFilterOptions() {
      setLookupLoading(true);
      setLookupError("");

      try {
        const [departmentResponse, companyResponse] =
          await Promise.all([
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
          Array.isArray(companyResponse?.data)
            ? companyResponse.data
            : []
        );
      } catch (err) {
        if (active) {
          setLookupError(getErrorMessage(err));
        }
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
  }, []);

  // Fetch report preview only when the batch is valid.
  useEffect(() => {
    const currentRequestId = ++requestId.current;

    // An incomplete or invalid batch must never trigger a report request.
    if (!isValidAcademicBatch(filters.batch)) {
      setLoading(false);
      setStudents([]);

      setPagination((previous) => ({
        ...previous,
        total: 0,
        totalPages: 0,
      }));

      setError(
        "Please enter a valid academic batch in YYYY-YY format, such as 2026-27."
      );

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

        setStudents(
          Array.isArray(response?.data)
            ? response.data
            : []
        );

        setPagination((previous) => ({
          ...previous,
          page: response?.page ?? previous.page,
          total: response?.total ?? 0,
          totalPages: response?.totalPages ?? 0,
          limit: response?.limit ?? previous.limit,
        }));
      } catch (err) {
        if (currentRequestId !== requestId.current) return;

        setStudents([]);

        setPagination((previous) => ({
          ...previous,
          total: 0,
          totalPages: 0,
        }));

        setError(getErrorMessage(err));
      } finally {
        if (currentRequestId === requestId.current) {
          setLoading(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
    };
  }, [filters, pagination.page, pagination.limit]);

  // Export report using the currently selected filters.
  const handleExport = async (format) => {
    if (!isBatchValid) {
      setError(
        "Please enter a valid academic batch in YYYY-YY format."
      );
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
      setError(getErrorMessage(err));
    } finally {
      setExporting("");
    }
  };

  // Identify currently applied filters.
  const activeFilters = Object.entries(filters).filter(
    ([key, value]) => key !== "search" && value !== "ALL"
  );

  const filterLabels = {
    department: "Department",
    batch: "Batch",
    company: "Company",
    placementStatus: "Status",
  };

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#FECC00]/50 bg-[#FECC00]/20">
            <FileSpreadsheet className="h-5 w-5 text-[#111827]" />
          </div>

          <div>
            <h1 className="text-lg font-bold tracking-tight text-[#111827]">
              Report Builder &amp; Exports
            </h1>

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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {TEMPLATES.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => applyTemplate(template)}
              aria-pressed={selectedTemplate === template.id}
              className={`rounded border p-3 text-left transition hover:border-[#FECC00] hover:bg-yellow-50 ${selectedTemplate === template.id
                ? "border-[#FECC00] bg-yellow-50"
                : "border-[#E5E7EB] bg-[#F8FAFC]"
                }`}
            >
              <p className="text-xs font-bold text-[#111827]">
                {template.title}
              </p>

              <p className="mt-1 text-xs leading-5 text-gray-600">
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

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {/* Search */}
          <label className="sm:col-span-2 xl:col-span-1">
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
          <label>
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
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-gray-700">
              Batch
            </span>

            <input
              type="text"
              value={filters.batch === "ALL" ? "" : filters.batch}
              onChange={(event) =>
                updateFilter(
                  "batch",
                  event.target.value.trim() || "ALL"
                )
              }
              placeholder="e.g. 2026-27"
              aria-invalid={!isBatchValid}
              aria-describedby={!isBatchValid ? "batch-error" : undefined}
              className={`w-full rounded border px-3 py-2 text-xs outline-none ${!isBatchValid
                ? "border-red-400 focus:border-red-500"
                : "border-[#D1D5DB] focus:border-[#111827]"
                }`}
            />

            {!isBatchValid && (
              <span
                id="batch-error"
                className="mt-1 block text-[11px] text-red-600"
              >
                Enter a valid batch, e.g. 2026-27.
              </span>
            )}
          </label>

          {/* Company */}
          <label>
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
          <label>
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
      <div className="overflow-hidden rounded border border-[#E5E7EB] bg-white">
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

          <span className="rounded border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-gray-700">
            {pagination.total} Records
          </span>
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

          <table className="w-full min-w-[1050px] border-collapse text-left text-xs">
            <thead className="bg-[#F8FAFC] text-gray-600">
              <tr>
                {[
                  "#",
                  "Name",
                  "PRN",
                  "Department",
                  "Batch",
                  "Status",
                  "Company",
                  "Package",
                  "Offer",
                ].map((heading) => (
                  <th
                    key={heading}
                    className="border-b border-[#E5E7EB] px-3 py-3 font-semibold"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {!loading && students.length === 0 && !error && (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-10 text-center text-gray-500"
                  >
                    No student records match the selected filters.
                  </td>
                </tr>
              )}

              {students.map((student, index) => (
                <tr
                  key={student.id || student.PRN}
                  className="border-b border-[#E5E7EB] last:border-0 hover:bg-gray-50"
                >
                  <td className="px-3 py-3 text-gray-500">
                    {(pagination.page - 1) * pagination.limit + index + 1}
                  </td>

                  <td className="px-3 py-3 font-semibold text-[#111827]">
                    {student.name || "—"}
                  </td>

                  <td className="px-3 py-3 text-gray-700">
                    {student.PRN || "—"}
                  </td>

                  <td className="px-3 py-3 text-gray-700">
                    {student.department || "—"}
                  </td>

                  <td className="px-3 py-3 text-gray-700">
                    {student.batch || "—"}
                  </td>

                  <td className="px-3 py-3">
                    <span
                      className={`rounded px-2 py-1 text-[11px] font-semibold ${student.placementStatus === "PLACED"
                        ? "bg-green-50 text-green-700"
                        : "bg-orange-50 text-orange-700"
                        }`}
                    >
                      {student.placementStatus === "PLACED"
                        ? "Placed"
                        : "Not placed"}
                    </span>
                  </td>

                  <td className="px-3 py-3 text-gray-700">
                    {student.company || "—"}
                  </td>

                  <td className="px-3 py-3 text-gray-700">
                    {formatPackage(student.packageLPA)}
                  </td>

                  <td className="px-3 py-3 text-gray-700">
                    {student.offerStatus || "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] px-4 py-3">
          <p className="text-xs text-gray-500">
            Page {pagination.page} of {Math.max(pagination.totalPages, 1)}
          </p>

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
