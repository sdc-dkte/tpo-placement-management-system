import { useSearchParams } from "react-router-dom";
import React, {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  AlertCircle,
  Building2,
  RefreshCw,
} from "lucide-react";


import { getCompaniesApi, createCompanyApi, updateCompanyApi } from "../../api/companies";

import CompanyCard from "./companies/CompanyCard";
import CompanyFilters from "./companies/CompanyFilters";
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
          <div className="flex items-start gap-3">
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

function ErrorBanner({ message, onRetry }) {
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
        className="inline-flex shrink-0 items-center gap-2 self-start text-sm font-medium text-red-700 hover:underline sm:self-center"
      >
        <RefreshCw size={14} />
        Retry
      </button>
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

  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get("create") !== "1") return;
    setCompanyToEdit(null);
    setIsFormOpen(true);
    setSearchParams(previous => {
      const next = new URLSearchParams(previous);
      next.delete("create");
      return next;
    }, { replace: true });
  }, [searchParams, setSearchParams]);

  const [companyToEdit, setCompanyToEdit] = useState(null);

  const [selectedCompany, setSelectedCompany] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const [successMessage, setSuccessMessage] = useState("");

  // Debounce search so we do not send a request on every keystroke.
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [search]);

  // Reset pagination when search or status filter changes.
  useEffect(() => {
    setCurrentPage(1);
  }, [debouncedSearch, status]);

  const handleUnauthorized = useCallback(() => {
    localStorage.removeItem("tpo_auth_token");
    window.location.assign("/login");
  }, []);

  const fetchCompanies = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const response = await getCompaniesApi({
        page: currentPage,
        limit: PAGE_SIZE,
        search: debouncedSearch,
        isActive: status,
      });

      const fetchedCompanies = Array.isArray(response?.data)
        ? response.data
        : [];

      const serverPagination = response?.pagination || {};

      // Handle a page that no longer exists after filtering/deletion.
      const totalPages = serverPagination.totalPages || 0;

      if (totalPages > 0 && currentPage > totalPages) {
        setCurrentPage(totalPages);
        return;
      }

      setCompanies(fetchedCompanies);

      setPagination({
        page: serverPagination.page || currentPage,
        limit: serverPagination.limit || PAGE_SIZE,
        total: serverPagination.total || 0,
        totalPages,
      });
    } catch (err) {
      if (err.status === 401) {
        handleUnauthorized();
        return;
      }

      if (err.status === 403) {
        setError("You do not have permission to view the company directory.");
      } else {
        setError(err.message || "Unable to load companies. Please try again.");
      }
    } finally {
      setIsLoading(false);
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

  const openAddModal = () => {
    setCompanyToEdit(null);
    setIsFormOpen(true);
  };

  const openEditModal = (company) => {
    setCompanyToEdit(company);
    setIsFormOpen(true);
  };

  const closeFormModal = () => {
    setIsFormOpen(false);
    setCompanyToEdit(null);
  };

  const handleCompanySubmit = async (formData) => {
    try {
      if (companyToEdit) {
        await updateCompanyApi(companyToEdit.id, formData);
        setSuccessMessage("Company details updated successfully.");
      } else {
        await createCompanyApi(formData);
        setSuccessMessage("Company created successfully.");
      }

      closeFormModal();

      // Refresh the directory after a successful create/update.
      await fetchCompanies();

      // Refresh the drawer's company data if it is open.
      if (selectedCompany?.id === companyToEdit?.id) {
        setSelectedCompany((previous) => ({
          ...previous,
          ...formData,
        }));
      }

      setTimeout(() => setSuccessMessage(""), 3500);
    } catch (err) {
      if (err.status === 401) {
        handleUnauthorized();
        return;
      }

      // Throwing lets the modal display the validation/conflict error
      // without closing or clearing the user's form.
      throw err;
    }
  };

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

  const hasActiveFilters = search.trim() !== "" || status !== "ALL";

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Sticky page header */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E5E7EB] bg-white px-4 sm:px-6 lg:px-8">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-gray-900">
            Company Directory
          </h1>
          <p className="hidden text-xs text-gray-500 sm:block">
            Manage recruiting companies and hiring activity.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-md bg-[#FECC00] px-4 py-2 text-sm font-semibold text-gray-900 transition-colors hover:bg-[#F2C000] focus:outline-none focus:ring-2 focus:ring-[#FECC00] focus:ring-offset-2"
        >
          <span className="text-lg leading-none">+</span>
          Add Company
        </button>
      </header>

      <main className="mx-auto max-w-[1600px] space-y-5 p-4 sm:p-6 lg:p-8">
        {/* Success feedback */}
        {successMessage && (
          <div className="rounded-md border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
            {successMessage}
          </div>
        )}

        {/* Page introduction */}
        <section>
          <div className="flex items-center gap-2">
            <Building2 size={20} className="text-gray-600" />

            <h2 className="text-base font-semibold text-gray-900">
              Recruiting Partners
            </h2>
          </div>

          <p className="mt-1 text-sm text-gray-500">
            Browse companies, manage job roles, and review campus hiring records.
          </p>
        </section>

        {/* Search and filters */}
        <CompanyFilters
          search={search}
          onSearchChange={setSearch}
          status={status}
          onStatusChange={setStatus}
          onClear={clearFilters}
          onAddCompany={openAddModal}
        />

        {/* API error */}
        {error && (
          <ErrorBanner
            message={error}
            onRetry={fetchCompanies}
          />
        )}

        {/* Company count */}
        {!isLoading && !error && (
          <div className="text-sm text-gray-500">
            {pagination.total}{" "}
            {pagination.total === 1 ? "company" : "companies"} found
          </div>
        )}

        {/* Loading state */}
        {isLoading ? (
          <LoadingSkeleton />
        ) : companies.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {companies.map((company) => (
                <CompanyCard
                  key={company.id}
                  company={company}
                  onView={() => openCompanyDrawer(company)}
                />
              ))}
            </div>

            <CompanyPagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              total={pagination.total}
              limit={pagination.limit}
              onPageChange={setCurrentPage}
            />
          </>
        ) : !error ? (
          /* Empty state */
          <div className="rounded-md border border-dashed border-[#CBD5E1] bg-white px-5 py-14 text-center">
            <Building2
              size={32}
              className="mx-auto text-gray-400"
            />

            <h3 className="mt-4 text-base font-semibold text-gray-900">
              {hasActiveFilters
                ? "No companies match your filters"
                : "No companies added yet"}
            </h3>

            <p className="mx-auto mt-1 max-w-md text-sm text-gray-500">
              {hasActiveFilters
                ? "Try changing your search or status filter."
                : "Add your first recruiting company to start managing campus hiring activity."}
            </p>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-md border border-[#D1D5DB] px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Clear Filters
                </button>
              )}

              <button
                type="button"
                onClick={openAddModal}
                className="rounded-md bg-[#FECC00] px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-[#F2C000]"
              >
                + Add Company
              </button>
            </div>
          </div>
        ) : null}
      </main>

      {/* Add/Edit Company Modal */}
      <CompanyFormModal
        isOpen={isFormOpen}
        onClose={closeFormModal}
        company={companyToEdit}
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