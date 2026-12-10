import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, Info, RefreshCw, ShieldAlert } from "lucide-react";
import { useAuth } from "../../../context/useAuth";
import {
  getDashboardOverviewApi,
  getDashboardDepartmentOverviewApi,
  getAnalyticsDepartmentsListApi,
  getAnalyticsCompaniesListApi,
  getAnalyticsOverviewApi,
  getAnalyticsDepartmentsApi,
  getAnalyticsMonthlyApi,
  getAnalyticsCompaniesApi,
  getAnalyticsYearlyApi,
} from "../../../api/analytics";
import { DEFAULT_FILTERS, validateYearRange } from "./analyticsUtils";
import AnalyticsFilterToolbar from "./AnalyticsFilterToolbar";
import AnalyticsKpiStrip from "./AnalyticsKpiStrip";
import BranchMatrixPanel from "./BranchMatrixPanel";
import MonthlyMomentumChart from "./MonthlyMomentumChart";
import TopRecruitersTable from "./TopRecruitersTable";
import YearlyProgressionPanel from "./YearlyProgressionPanel";

/**
 * Tab 1: Analytics Overview (/analytics)
 * Filterable institutional placement metrics, all-branch matrix,
 * monthly momentum, top recruiters & multi-year trends.
 */
export default function AnalyticsOverviewTab({ onOpenReports }) {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [departments, setDepartments] = useState([]);
  const [companies, setCompanies] = useState([]);

  const [dashboardOverview, setDashboardOverview] = useState(null);
  const [dashboardDeptFallback, setDashboardDeptFallback] = useState(null);
  const [analyticsOverview, setAnalyticsOverview] = useState(null);
  const [allBranchesAnalytics, setAllBranchesAnalytics] = useState(null);
  const [scopedDepartmentKpi, setScopedDepartmentKpi] = useState(null);
  const [monthlyAnalytics, setMonthlyAnalytics] = useState(null);
  const [companiesAnalytics, setCompaniesAnalytics] = useState(null);
  const [yearlyAnalytics, setYearlyAnalytics] = useState(null);

  const [pendingEndpoints, setPendingEndpoints] = useState({
    overview: false,
    departments: false,
    monthly: false,
    companies: false,
    yearly: false,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [validationError, setValidationError] = useState(null);
  const [accessDeniedError, setAccessDeniedError] = useState(null);
  const [serverError, setServerError] = useState(null);

  const requestCounterRef = useRef(0);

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
          err?.message || "Access restricted to TPO Admin / Staff accounts."
        );
        return "FORBIDDEN";
      }
      if (status === 400) {
        setValidationError(err?.message || "Invalid analytics filter parameters.");
        return "BAD_REQUEST";
      }
      return "SERVER_OR_OTHER";
    },
    [logout, navigate]
  );

  // Load reference lists (departments + companies) once on mount
  const loadReferenceLists = useCallback(async () => {
    const [deptRes, compRes] = await Promise.allSettled([
      getAnalyticsDepartmentsListApi({ limit: 50 }),
      getAnalyticsCompaniesListApi({ limit: 100 }),
    ]);

    if (deptRes.status === "fulfilled") {
      setDepartments(Array.isArray(deptRes.value?.data) ? deptRes.value.data : []);
    } else {
      const handled = await handleHttpError(deptRes.reason);
      if (handled === "AUTH_REDIRECT" || handled === "FORBIDDEN") return false;
    }

    if (compRes.status === "fulfilled") {
      setCompanies(Array.isArray(compRes.value?.data) ? compRes.value.data : []);
    } else {
      const handled = await handleHttpError(compRes.reason);
      if (handled === "AUTH_REDIRECT" || handled === "FORBIDDEN") return false;
    }

    return true;
  }, [handleHttpError]);

  const fetchAnalytics = useCallback(
    async (activeFilters, { background = false } = {}) => {
      const requestId = ++requestCounterRef.current;

      if (background) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      setServerError(null);
      setAccessDeniedError(null);

      const rangeError = validateYearRange(
        activeFilters.fromYear,
        activeFilters.toYear
      );
      setValidationError(rangeError);

      const deptId = activeFilters.departmentId || undefined;
      const compId = activeFilters.companyId || undefined;
      const ay = activeFilters.academicYear || undefined;

      try {
        const [
          dashOverviewSettled,
          anOverviewSettled,
          allDeptsSettled,
          scopedDeptSettled,
          monthlySettled,
          companiesSettled,
          yearlySettled,
        ] = await Promise.allSettled([
          getDashboardOverviewApi(),
          getAnalyticsOverviewApi({ academicYear: ay }),
          getAnalyticsDepartmentsApi({ academicYear: ay }),
          deptId
            ? getAnalyticsDepartmentsApi({
                academicYear: ay,
                departmentId: deptId,
              })
            : Promise.resolve(null),
          getAnalyticsMonthlyApi({
            academicYear: ay,
            departmentId: deptId,
            companyId: compId,
          }),
          getAnalyticsCompaniesApi({
            academicYear: ay,
            companyId: compId,
            departmentId: deptId,
          }),
          rangeError
            ? Promise.resolve(null)
            : getAnalyticsYearlyApi({
                fromYear: activeFilters.fromYear,
                toYear: activeFilters.toYear,
                departmentId: deptId,
              }),
        ]);

        if (requestId !== requestCounterRef.current) return;

        // Check critical auth/permission errors across all responses
        const settledList = [
          dashOverviewSettled,
          anOverviewSettled,
          allDeptsSettled,
          scopedDeptSettled,
          monthlySettled,
          companiesSettled,
          yearlySettled,
        ];

        for (const result of settledList) {
          if (result.status === "rejected" && result.reason?.status === 401) {
            await handleHttpError(result.reason);
            return;
          }
        }
        for (const result of settledList) {
          if (result.status === "rejected" && result.reason?.status === 403) {
            await handleHttpError(result.reason);
            return;
          }
        }

        // Dashboard overview (live on main)
        if (dashOverviewSettled.status === "fulfilled") {
          setDashboardOverview(dashOverviewSettled.value?.data || null);
        }

        const nextPending = {
          overview: false,
          departments: false,
          monthly: false,
          companies: false,
          yearly: false,
        };
        let firstServerFailure = null;

        const inspectError = async (reason, key) => {
          if (reason?.status === 404) {
            nextPending[key] = true;
            return;
          }
          if (reason?.status === 400) {
            await handleHttpError(reason);
            return;
          }
          if (!firstServerFailure) {
            firstServerFailure =
              reason?.message || "Failed to load institutional analytics data.";
          }
        };

        // /analytics/overview
        if (anOverviewSettled.status === "fulfilled") {
          setAnalyticsOverview(anOverviewSettled.value?.data || null);
        } else {
          setAnalyticsOverview(null);
          await inspectError(anOverviewSettled.reason, "overview");
        }

        // /analytics/departments (all 8 branches)
        if (allDeptsSettled.status === "fulfilled") {
          setAllBranchesAnalytics(
            Array.isArray(allDeptsSettled.value?.data)
              ? allDeptsSettled.value.data
              : []
          );
        } else {
          setAllBranchesAnalytics(null);
          await inspectError(allDeptsSettled.reason, "departments");
        }

        // /analytics/departments?departmentId=... (scoped KPI switch)
        if (deptId) {
          if (scopedDeptSettled.status === "fulfilled") {
            const arr = scopedDeptSettled.value?.data;
            setScopedDepartmentKpi(
              Array.isArray(arr) && arr.length > 0 ? arr[0] : null
            );
            setDashboardDeptFallback(null);
          } else {
            setScopedDepartmentKpi(null);
            await inspectError(scopedDeptSettled.reason, "departments");
            // Live fallback from /dashboard/departments/:id if PR #30 is 404
            if (scopedDeptSettled.reason?.status === 404) {
              try {
                const dashDept = await getDashboardDepartmentOverviewApi(deptId);
                if (requestId === requestCounterRef.current) {
                  setDashboardDeptFallback(dashDept?.data || null);
                }
              } catch (dashErr) {
                const handled = await handleHttpError(dashErr);
                if (handled === "AUTH_REDIRECT" || handled === "FORBIDDEN") return;
              }
            }
          }
        } else {
          setScopedDepartmentKpi(null);
          setDashboardDeptFallback(null);
        }

        // /analytics/monthly
        if (monthlySettled.status === "fulfilled") {
          setMonthlyAnalytics(
            Array.isArray(monthlySettled.value?.data)
              ? monthlySettled.value.data
              : []
          );
        } else {
          setMonthlyAnalytics(null);
          await inspectError(monthlySettled.reason, "monthly");
        }

        // /analytics/companies
        if (companiesSettled.status === "fulfilled") {
          setCompaniesAnalytics(
            Array.isArray(companiesSettled.value?.data)
              ? companiesSettled.value.data
              : []
          );
        } else {
          setCompaniesAnalytics(null);
          await inspectError(companiesSettled.reason, "companies");
        }

        // /analytics/yearly
        if (!rangeError) {
          if (yearlySettled.status === "fulfilled") {
            setYearlyAnalytics(
              Array.isArray(yearlySettled.value?.data)
                ? yearlySettled.value.data
                : []
            );
          } else {
            setYearlyAnalytics(null);
            await inspectError(yearlySettled.reason, "yearly");
          }
        }

        if (requestId !== requestCounterRef.current) return;

        setPendingEndpoints(nextPending);
        if (firstServerFailure) {
          setServerError(firstServerFailure);
        }
      } finally {
        if (requestId === requestCounterRef.current) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [handleHttpError]
  );

  // Initial load
  useEffect(() => {
    let active = true;
    (async () => {
      const ok = await loadReferenceLists();
      if (active && ok) {
        await fetchAnalytics(DEFAULT_FILTERS);
      } else if (active) {
        setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadReferenceLists, fetchAnalytics]);

  const handleFilterChange = (field, value) => {
    const nextFilters = { ...filters, [field]: value };
    setFilters(nextFilters);
    fetchAnalytics(nextFilters, { background: true });
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    fetchAnalytics(DEFAULT_FILTERS, { background: true });
  };

  const handleRefresh = () => {
    fetchAnalytics(filters, { background: true });
  };

  // Department id -> code map (since /analytics/departments omits departmentCode)
  const departmentCodeMap = useMemo(() => {
    const map = {};
    departments.forEach((dept) => {
      map[dept.id] = dept.code;
    });
    return map;
  }, [departments]);

  const selectedDepartment = useMemo(
    () => departments.find((d) => String(d.id) === String(filters.departmentId)),
    [departments, filters.departmentId]
  );

  const selectedCompany = useMemo(
    () => companies.find((c) => String(c.id) === String(filters.companyId)),
    [companies, filters.companyId]
  );

  const scopeSummary = useMemo(() => {
    const branchPart = selectedDepartment
      ? selectedDepartment.code || selectedDepartment.name
      : "All Branches";
    const companyPart = selectedCompany ? ` · ${selectedCompany.name}` : "";
    return `Showing scoped metrics for ${branchPart}${companyPart} · AY ${filters.academicYear}`;
  }, [selectedDepartment, selectedCompany, filters.academicYear]);

  // All 8 branches for BranchMatrixPanel (PR #30 first, /dashboard/overview fallback)
  const branchRows = useMemo(() => {
    if (Array.isArray(allBranchesAnalytics)) {
      return allBranchesAnalytics.map((item) => ({
        ...item,
        departmentCode: departmentCodeMap[item.departmentId] || "",
      }));
    }
    if (Array.isArray(dashboardOverview?.departmentSummaries)) {
      return dashboardOverview.departmentSummaries.map((item) => ({
        departmentId: item.departmentId,
        departmentName: item.departmentName,
        departmentCode: item.departmentCode || departmentCodeMap[item.departmentId] || "",
        totalStudents: item.totalStudents,
        placedStudents: item.placedStudents,
        notPlacedStudents: item.unplacedStudents,
        placementPercentage: item.placementPercentage,
        averagePackageLPA: item.averagePackage,
      }));
    }
    return [];
  }, [allBranchesAnalytics, dashboardOverview, departmentCodeMap]);

  // Compute scoped KPIs strictly from real API data
  const kpis = useMemo(() => {
    const hasDept = Boolean(filters.departmentId);
    const hasCompany = Boolean(filters.companyId);

    const activeCompanyRow =
      hasCompany && Array.isArray(companiesAnalytics) && companiesAnalytics.length > 0
        ? companiesAnalytics[0]
        : null;

    // Base cohort metrics (department-scoped -> overview -> dashboard fallback)
    let baseCohort = null;
    if (hasDept && scopedDepartmentKpi) {
      baseCohort = {
        totalStudents: scopedDepartmentKpi.totalStudents,
        placedStudents: scopedDepartmentKpi.placedStudents,
        notPlacedStudents: scopedDepartmentKpi.notPlacedStudents,
        placementPercentage: scopedDepartmentKpi.placementPercentage,
        averagePackageLPA: scopedDepartmentKpi.averagePackageLPA,
        highestPackageLPA: scopedDepartmentKpi.highestPackageLPA,
      };
    } else if (hasDept && dashboardDeptFallback) {
      baseCohort = {
        totalStudents: dashboardDeptFallback.totalStudents,
        placedStudents: dashboardDeptFallback.placedStudents,
        notPlacedStudents: dashboardDeptFallback.unplacedStudents,
        placementPercentage: dashboardDeptFallback.placementPercentage,
        averagePackageLPA: dashboardDeptFallback.averagePackage,
        highestPackageLPA: dashboardDeptFallback.highestPackage,
      };
    } else if (analyticsOverview) {
      baseCohort = {
        totalStudents: analyticsOverview.totalStudents,
        placedStudents: analyticsOverview.placedStudents,
        notPlacedStudents: analyticsOverview.notPlacedStudents,
        placementPercentage: analyticsOverview.placementPercentage,
        averagePackageLPA: analyticsOverview.averagePackageLPA,
        highestPackageLPA: analyticsOverview.highestPackageLPA,
      };
    } else if (dashboardOverview) {
      baseCohort = {
        totalStudents: dashboardOverview.totalStudents,
        placedStudents: dashboardOverview.placedStudents,
        notPlacedStudents: dashboardOverview.unplacedStudents,
        placementPercentage: dashboardOverview.placementPercentage,
        averagePackageLPA: dashboardOverview.averagePackage,
        highestPackageLPA: dashboardOverview.highestPackage,
      };
    }

    // Participating companies / filtered recruiter count
    let participatingCompanies = null;
    if ((hasDept || hasCompany) && Array.isArray(companiesAnalytics)) {
      participatingCompanies = companiesAnalytics.length;
    } else if (analyticsOverview?.totalCompanies !== undefined) {
      participatingCompanies = analyticsOverview.totalCompanies;
    } else if (Array.isArray(companiesAnalytics)) {
      participatingCompanies = companiesAnalytics.length;
    } else if (companies.length > 0) {
      participatingCompanies = companies.length;
    }

    // Active / scoped drives count
    const ongoing = dashboardOverview?.ongoingDrives ?? 0;
    const upcoming = dashboardOverview?.upcomingDrives ?? 0;
    let drivesLabel = "Active Drives";
    let drivesCount = dashboardOverview ? ongoing + upcoming : null;
    let drivesSubtext = dashboardOverview
      ? `${ongoing} ongoing · ${upcoming} upcoming`
      : "Live schedule";

    if ((hasDept || hasCompany) && Array.isArray(companiesAnalytics)) {
      const scopedDrives = companiesAnalytics.reduce(
        (sum, c) => sum + (c.totalDrives || 0),
        0
      );
      drivesLabel = "Scoped Drives";
      drivesCount = scopedDrives;
      drivesSubtext = `AY ${filters.academicYear} drives in scope`;
    } else if (
      analyticsOverview?.totalDrives !== undefined &&
      !dashboardOverview
    ) {
      drivesLabel = "Season Drives";
      drivesCount = analyticsOverview.totalDrives;
      drivesSubtext = `Total drives in AY ${filters.academicYear}`;
    }

    // Top recruiter label for Highest CTC subtext
    const topEarner = Array.isArray(companiesAnalytics)
      ? [...companiesAnalytics]
          .filter((c) => (c.highestPackageLPA || 0) > 0)
          .sort((a, b) => (b.highestPackageLPA || 0) - (a.highestPackageLPA || 0))[0]
      : null;

    const branchLabel = selectedDepartment
      ? selectedDepartment.code || selectedDepartment.name
      : "All Branches";

    const averagePackageLPA = activeCompanyRow
      ? activeCompanyRow.averagePackageLPA
      : baseCohort?.averagePackageLPA;

    const highestPackageLPA = activeCompanyRow
      ? activeCompanyRow.highestPackageLPA
      : baseCohort?.highestPackageLPA;

    return {
      totalStudents: baseCohort?.totalStudents ?? 0,
      placedStudents: baseCohort?.placedStudents ?? 0,
      notPlacedStudents: baseCohort?.notPlacedStudents ?? 0,
      placementPercentage: baseCohort?.placementPercentage ?? 0,
      averagePackageLPA,
      highestPackageLPA,
      averageSubtext: activeCompanyRow
        ? `${activeCompanyRow.companyName} · ${filters.academicYear}`
        : `${branchLabel} · ${filters.academicYear}`,
      highestSubtext: activeCompanyRow
        ? `${activeCompanyRow.companyName} · ${filters.academicYear}`
        : topEarner
        ? `${topEarner.companyName} · ${filters.academicYear}`
        : `Confirmed & selected (${filters.academicYear})`,
      participatingCompanies,
      isFilteredRecruiters: hasDept || hasCompany,
      recruitersSubtext: hasDept
        ? `Scoped to ${branchLabel}`
        : hasCompany
        ? "Filtered recruiter"
        : `Active in AY ${filters.academicYear}`,
      drivesLabel,
      drivesCount,
      drivesSubtext,
    };
  }, [
    filters.departmentId,
    filters.companyId,
    filters.academicYear,
    companiesAnalytics,
    scopedDepartmentKpi,
    dashboardDeptFallback,
    analyticsOverview,
    dashboardOverview,
    companies.length,
    selectedDepartment,
  ]);

  const anyPr30Pending =
    pendingEndpoints.overview ||
    pendingEndpoints.departments ||
    pendingEndpoints.monthly ||
    pendingEndpoints.companies ||
    pendingEndpoints.yearly;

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
    <div className="space-y-4">
      {/* Filter Toolbar */}
      <AnalyticsFilterToolbar
        filters={filters}
        departments={departments}
        companies={companies}
        isLoading={isLoading}
        isRefreshing={isRefreshing}
        validationError={validationError}
        scopeSummary={scopeSummary}
        onFilterChange={handleFilterChange}
        onResetFilters={handleResetFilters}
        onRefresh={handleRefresh}
        onOpenReports={onOpenReports}
      />

      {/* Non-blocking 500 / Server Error Banner with Retry */}
      {serverError && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded px-4 py-3 flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="flex items-center gap-2 text-xs text-red-800 font-medium">
            <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{serverError}</span>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-white border border-red-300 hover:bg-red-100 text-xs font-semibold text-red-800 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* Subtle notice when live /dashboard/* is active and PR #30 /analytics/* is pending merge */}
      {!isLoading && anyPr30Pending && !serverError && (
        <div className="bg-slate-50 border border-[#E5E7EB] rounded px-4 py-2.5 flex items-center gap-2 text-xs text-gray-600">
          <Info className="w-4 h-4 text-gray-500 shrink-0" />
          <span>
            Showing live metrics from <code className="font-mono text-[#111827]">/dashboard/*</code>.
            Extended seasonal, monthly, recruiter, and yearly panels will populate automatically once{" "}
            <code className="font-mono text-[#111827]">/analytics/*</code> (PR #30) is merged to <code className="font-mono text-[#111827]">main</code>.
          </span>
        </div>
      )}

      {/* 5 Scoped KPI Cards */}
      <AnalyticsKpiStrip kpis={kpis} isLoading={isLoading} />

      {/* Middle Row: All-Branch Matrix + Monthly Momentum SVG Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <BranchMatrixPanel
          branches={branchRows}
          academicYear={filters.academicYear}
          selectedDepartmentId={filters.departmentId}
          isLoading={isLoading}
        />

        <MonthlyMomentumChart
          monthlyData={monthlyAnalytics}
          isLoading={isLoading}
          isEndpointPending={pendingEndpoints.monthly}
        />
      </div>

      {/* Bottom Row: Top Recruiting Partners + Multi-Year Progression */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7">
          <TopRecruitersTable
            companies={companiesAnalytics}
            isLoading={isLoading}
            isEndpointPending={pendingEndpoints.companies}
          />
        </div>
        <div className="lg:col-span-5">
          <YearlyProgressionPanel
            yearlyData={yearlyAnalytics}
            fromYear={filters.fromYear}
            toYear={filters.toYear}
            isLoading={isLoading}
            isEndpointPending={pendingEndpoints.yearly}
          />
        </div>
      </div>
    </div>
  );
}
