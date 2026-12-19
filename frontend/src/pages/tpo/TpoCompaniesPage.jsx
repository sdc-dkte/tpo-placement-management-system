
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  AlertCircle,
  Building2,
  RefreshCw,
  Search,
  X,
  Plus,
} from "lucide-react";

import {
  getCompaniesApi,
  createCompanyApi,
  updateCompanyApi,
} from "../../api/companies";

import CompanyCard from "./companies/CompanyCard";
import CompanyPagination from "./companies/CompanyPagination";
import CompanyFormModal from "./companies/CompanyFormModal";
import CompanyDetailDrawer from "./companies/CompanyDetailDrawer";

const PAGE_SIZE = 20;

function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }).map((_, index) => (
        <div
          key={index}
          className="animate-pulse rounded-md border border-[#E5E7EB] bg-white p-5"
        >
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-md bg-gray-200" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded bg-gray-200" />
              <div className="h-3 w-1/2 rounded bg-gray-200" />
            </div>
          </div>
          <div className="mt-5 h-3 w-full rounded bg-gray-200" />
          <div className="mt-2 h-3 w-4/5 rounded bg-gray-200" />
          <div className="mt-6 flex gap-5">
            <div className="h-4 w-20 rounded bg-gray-200" />
            <div className="h-4 w-20 rounded bg-gray-200" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorBanner({ message, onRetry, loading }) {
  return (
    <div className="flex flex-col gap-3 rounded-md border border-red-200 bg-red-50 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-2">
        <AlertCircle
          size={18}
          className="mt-0.5 shrink-0 text-red-600"
        />
        <p className="text-sm text-red-700">{message}</p>
      </div>

      <button
        type="button"
        onClick={onRetry}
        disabled={loading}
        className="inline-flex shrink-0 items-center gap-2 self-start text-sm font-semibold text-red-700 hover:underline disabled:opacity-50 sm:self-center"
      >
        <RefreshCw
          size={14}
          className={loading ? "animate-spin" : ""}
        />
        Retry
      </button>
    </div>
  );
}

function SuccessBanner({ message }) {
  if (!message) return null;

  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700"
    >
      <span className="font-semibold">Success:</span>
      {message}
    </div>
  );
}

export default function TpoCompaniesPage() {
  const [companies, setCompanies] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("ALL");

  const [currentPage, setCurrentPage] = useState(1);

  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [companyToEdit, setCompanyToEdit] = useState(null);

  const [selectedCompany, setSelectedCompany] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [successMessage, setSuccessMessage] = useState("");

  // Prevent older API responses from overwriting newer results.
  const requestIdRef = useRef(0);

  const successTimeoutRef = useRef(null);

  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;

    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;

      if (successTimeoutRef.current) {
        clearTimeout(successTimeoutRef.current);
      }
    };
  }, []);

  // Debounced company search.
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [search]);

  // Reset pagination when filters change.
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, status]);

  const handleUnauthorized = useCallback(() => {
    localStorage.removeItem("tpo_auth_token");
    window.location.assign("/login");
  }, []);

  const showSuccess = useCallback((message) => {
    setSuccessMessage(message);

    if (successTimeoutRef.current) {
      clearTimeout(successTimeoutRef.current);
    }

    successTimeoutRef.current = setTimeout(() => {
      if (mountedRef.current) {
        setSuccessMessage("");
      }
    }, 3500);
  }, []);

  // Fetch companies with pagination and filters.
  const fetchCompanies = useCallback(async () => {
    const requestId = ++requestIdRef.current;

    setIsLoading(true);
    setError("");

    try {
      const response = await getCompaniesApi({
        page: currentPage,
        limit: PAGE_SIZE,
        search: debouncedSearch,
        isActive: status,
      });

      if (
        !mountedRef.current ||
        requestId !== requestIdRef.current
      ) {
        return;
      }

      const fetchedCompanies = Array.isArray(response?.data)
        ? response.data
        : [];

      const serverPagination = response?.pagination || {};

      const totalPages = Number(serverPagination.totalPages) || 0;

      // Correct invalid page after filtering.
      if (totalPages > 0 && currentPage > totalPages) {
        setCurrentPage(totalPages);
        return;
      }

      setCompanies(fetchedCompanies);

      setPagination({
        page: Number(serverPagination.page) || currentPage,
        limit: Number(serverPagination.limit) || PAGE_SIZE,
        total: Number(serverPagination.total) || 0,
        totalPages,
      });
    } catch (err) {
      if (
        !mountedRef.current ||
        requestId !== requestIdRef.current
      ) {
        return;
      }

      if (err.status === 401) {
        handleUnauthorized();
        return;
      }

      if (err.status === 403) {
        setError(
          "You do not have permission to view the company directory."
        );
      } else {
        setError(
          err.message ||
          "Unable to load companies. Please try again."
        );
      }
    } finally {
      if (
        mountedRef.current &&
        requestId === requestIdRef.current
      ) {
        setIsLoading(false);
      }
    }
  }, [
    currentPage,
    debouncedSearch,
    status,
    handleUnauthorized,
  ]);

  useEffect(() => {
    fetchCompanies();
  }, [fetchCompanies]);

  // Company form handlers.
  const openAddModal = () => {
    setCompanyToEdit(null);
    setIsFormOpen(true);
  };

  const openEditModal = (company) => {
    setCompanyToEdit(company);
    setIsDrawerOpen(false);
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setCompanyToEdit(null);
  };

  const handleCompanySubmit = async (formData) => {
    try {
      if (companyToEdit) {
        await updateCompanyApi(
          companyToEdit.id,
          formData
        );

        // Update selected company immediately.
        setSelectedCompany((previous) =>
          previous?.id === companyToEdit.id
            ? { ...previous, ...formData }
            : previous
        );

        showSuccess("Company details updated successfully.");
      } else {
        await createCompanyApi(formData);

        // New company should be visible on the first page.
        setCurrentPage(1);

        showSuccess("Company created successfully.");
      }

      closeFormModal();

      await fetchCompanies();
    } catch (err) {
      if (err.status === 401) {
        handleUnauthorized();
        return;
      }

      throw err;
    }
  };

  // Company detail drawer.
  const openCompanyDrawer = (company) => {
    setSelectedCompany(company);
    setIsDrawerOpen(true);
  };

  const closeCompanyDrawer = () => {
    setIsDrawerOpen(false);
    setSelectedCompany(null);
  };

  const handleCompanyUpdated = (updatedCompany) => {
    setCompanies((previous) =>
      previous.map((company) =>
        company.id === updatedCompany.id
          ? { ...company, ...updatedCompany }
          : company
      )
    );

    setSelectedCompany((previous) =>
      previous?.id === updatedCompany.id
        ? { ...previous, ...updatedCompany }
        : previous
    );

    fetchCompanies();
  };

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setStatus("ALL");
    setCurrentPage(1);
  };

  const hasActiveFilters =
    search.trim() !== "" || status !== "ALL";

  return (
    <div className="flex min-w-0 flex-1 flex-col bg-[#F8FAFC]">

      {/* Compact page header */}
      <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-[#E5E7EB] bg-white px-4 sm:px-6 lg:px-8">
        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight text-gray-900">
            Company Directory
          </h1>

          <p className="hidden text-xs text-gray-500 sm:block">
            Manage recruiting companies and hiring activity.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex shrink-0 items-center gap-2 rounded-md bg-[#FECC00] px-3 py-2 text-sm font-bold text-gray-900 hover:bg-[#F2C000] focus:outline-none focus:ring-2 focus:ring-[#FECC00] focus:ring-offset-2 sm:px-4"
        >
          <Plus size={16} />
          <span className="hidden xs:inline">
            Add Company
          </span>
          <span className="xs:hidden">
            Add
          </span>
        </button>
      </header>

      <main className="mx-auto w-full max-w-[1600px] space-y-5 p-4 sm:p-6 lg:p-8">

        {/* Success notification */}
        <SuccessBanner message={successMessage} />

        {/* Page introduction */}
        <section>
          <div className="flex items-center gap-2">
            <Building2
              size={20}
              className="text-gray-600"
            />

            <h2 className="text-base font-bold text-gray-900">
              Recruiting Partners
            </h2>
          </div>

          <p className="mt-1 text-sm text-gray-500">
            Browse companies, manage job roles, and review campus hiring records.
          </p>
        </section>

        {/* Search and filters */}
        <section className="rounded-md border border-[#E5E7EB] bg-white p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">

            {/* Search */}
            <div className="relative min-w-0 flex-1">
              <Search
                size={17}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />

              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search companies..."
                aria-label="Search companies"
                className="w-full rounded-md border border-[#D1D5DB] py-2.5 pl-9 pr-9 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-[#B69A00] focus:ring-2 focus:ring-[#FECC00]/30"
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-800"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {/* Status filters */}
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: "All Companies", value: "ALL" },
                { label: "Active", value: "true" },
                { label: "Inactive", value: "false" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={status === option.value}
                  onClick={() => setStatus(option.value)}
                  className={`rounded-md border px-3 py-2 text-xs font-semibold transition-colors ${status === option.value
                      ? "border-gray-900 bg-gray-900 text-white"
                      : "border-[#D1D5DB] bg-white text-gray-600 hover:bg-gray-50"
                    }`}
                >
                  {option.label}
                </button>
              ))}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-2 py-2 text-xs font-semibold text-gray-500 hover:text-gray-900"
                >
                  Clear filters
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Company count and refresh */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-500">
            {isLoading
              ? "Loading companies..."
              : `${pagination.total} ${pagination.total === 1
                ? "company"
                : "companies"
              } found`}
          </p>

          <button
            type="button"
            onClick={fetchCompanies}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-md border border-[#D1D5DB] bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RefreshCw
              size={14}
              className={isLoading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </div>

        {/* API error */}
        {error && (
          <ErrorBanner
            message={error}
            onRetry={fetchCompanies}
            loading={isLoading}
          />
        )}

        {/* Company content */}
        {isLoading ? (
          <LoadingSkeleton />
        ) : companies.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {companies.map((company) => (
                <CompanyCard
                  key={company.id}
                  company={company}
                  onView={openCompanyDrawer}
                />
              ))}
            </div>

            {/* Correct pagination props */}
            <div className="rounded-md border border-[#E5E7EB] bg-white px-4">
              <CompanyPagination
                currentPage={pagination.page}
                totalPages={pagination.totalPages}
                totalItems={pagination.total}
                pageSize={pagination.limit}
                onPageChange={setCurrentPage}
              />
            </div>
          </>
        ) : !error ? (
          /* Empty state */
          <div className="rounded-md border border-dashed border-[#CBD5E1] bg-white px-5 py-14 text-center">
            <Building2
              size={34}
              className="mx-auto text-gray-400"
            />

            <h3 className="mt-4 text-base font-bold text-gray-900">
              {hasActiveFilters
                ? "No companies match your filters"
                : "No companies added yet"}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              {hasActiveFilters
                ? "Try changing your search or status filter."
                : "Add your first recruiting company to start managing campus hiring activity."}
            </p>

            <div className="mt-5 flex flex-wrap justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-md border border-[#D1D5DB] px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                >
                  Clear Filters
                </button>
              )}

              <button
                type="button"
                onClick={openAddModal}
                className="rounded-md bg-[#FECC00] px-4 py-2 text-sm font-bold text-gray-900 hover:bg-[#F2C000]"
              >
                <Plus size={15} className="mr-1 inline" />
                Add Company
              </button>
            </div>
          </div>
        ) : null}
      </main>

      {/* Add / Edit Company Modal */}
      <CompanyFormModal
        isOpen={isFormOpen}
        onClose={closeFormModal}
        initialData={companyToEdit}
        onSubmit={handleCompanySubmit}
      />

      {/* Company Details Drawer */}
      <CompanyDetailDrawer
        company={selectedCompany}
        isOpen={isDrawerOpen}
        onClose={closeCompanyDrawer}
        onEdit={openEditModal}
        onCompanyUpdated={handleCompanyUpdated}
      />
    </div>
  );
}
