import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { AlertCircle, RefreshCw, ShieldAlert } from "lucide-react";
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
import {
  DEFAULT_FILTERS,
  extractApiErrorMessage,
  validateYearRange,
} from "./analyticsUtils";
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
export default function AnalyticsOverviewTab({ onSeasonChange }) {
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

  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isYearlyLoading, setIsYearlyLoading] = useState(false);
  const [loadedScope, setLoadedScope] = useState({
    academicYear: DEFAULT_FILTERS.academicYear,
    departmentId: DEFAULT_FILTERS.departmentId,
    companyId: DEFAULT_FILTERS.companyId,
  });
  const [validationError, setValidationError] = useState(null);
  const [accessDeniedError, setAccessDeniedError] = useState(null);
  const [serverError, setServerError] = useState(null);

  const requestCounterRef = useRef(0);
  const yearlyRequestCounterRef = useRef(0);

  const handleHttpError = useCallback(
    async (err) => {
      const status = err?.status;
      const message = extractApiErrorMessage(err);
      if (status === 401) {
        if (logout) {
          await logout().catch(() => {});
        }
        navigate("/login", { replace: true });
        return "AUTH_REDIRECT";
      }
      if (status === 403) {
        setAccessDeniedError(
          message || "Access restricted to TPO Admin / Staff accounts."
        );
        return "FORBIDDEN";
      }
      if (status === 400) {
        setValidationError(message || "Invalid analytics filter parameters.");
        return "BAD_REQUEST";
      }
      return "SERVER_OR_OTHER";
    },
    [logout, navigate]
  );

  // Load reference lists (departments + active companies)
  const loadReferenceLists = useCallback(async () => {
    const [deptRes, compRes] = await Promise.allSettled([
      getAnalyticsDepartmentsListApi({ limit: 50 }),
      getAnalyticsCompaniesListApi({ limit: 100, isActive: true }),
    ]);

    let refError = null;

    if (deptRes.status === "fulfilled") {
      setDepartments(Array.isArray(deptRes.value?.data) ? deptRes.value.data : []);
    } else {
      const handled = await handleHttpError(deptRes.reason);
      if (handled === "AUTH_REDIRECT" || handled === "FORBIDDEN") {
        return { ok: false, refError: null };
      }
      if (handled === "SERVER_OR_OTHER") {
        refError = extractApiErrorMessage(
          deptRes.reason,
          "Failed to load departments list."
        );
      }
    }

    if (compRes.status === "fulfilled") {
      setCompanies(Array.isArray(compRes.value?.data) ? compRes.value.data : []);
    } else {
      const handled = await handleHttpError(compRes.reason);
      if (handled === "AUTH_REDIRECT" || handled === "FORBIDDEN") {
        return { ok: false, refError: null };
      }
      if (handled === "SERVER_OR_OTHER" && !refError) {
        refError = extractApiErrorMessage(
          compRes.reason,
          "Failed to load companies list."
        );
      }
    }

    return { ok: true, refError };
  }, [handleHttpError]);

  const fetchAnalytics = useCallback(
    async (activeFilters, { background = false, initialRefError = null } = {}) => {
      const requestId = ++requestCounterRef.current;
      const yearlyReqId = ++yearlyRequestCounterRef.current;

      if (background) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }

      setServerError(initialRefError);
      setAccessDeniedError(null);

      const rangeError = validateYearRange(
        activeFilters.fromYear,
        activeFilters.toYear
      );
      setValidationError(rangeError);

      if (rangeError) {
        setYearlyAnalytics([]);
      }

      const deptId = activeFilters.departmentId || undefined;
      const compId = activeFilters.companyId || undefined;
      const ay = activeFilters.academicYear || undefined;

      try {
        const [
          anOverviewSettled,
          allDeptsSettled,
          scopedDeptSettled,
          monthlySettled,
          companiesSettled,
          yearlySettled,
        ] = await Promise.allSettled([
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

        let firstServerFailure = initialRefError;

        const inspectError = async (reason, { allow404Fallback = false } = {}) => {
          if (allow404Fallback && reason?.status === 404) {
            return;
          }
          if (reason?.status === 400) {
            await handleHttpError(reason);
            return;
          }
          if (!firstServerFailure) {
            firstServerFailure = extractApiErrorMessage(
              reason,
              "Failed to load institutional analytics data."
            );
          }
        };

        const loadFallback = async (fetcher, onSuccess, onReset, errorFallbackMsg) => {
          try {
            const res = await fetcher();
            if (requestId !== requestCounterRef.current) return { aborted: true };
            onSuccess(res?.data || null);
            return { aborted: false };
          } catch (dashErr) {
            if (requestId !== requestCounterRef.current) return { aborted: true };
            const handled = await handleHttpError(dashErr);
            if (handled === "AUTH_REDIRECT" || handled === "FORBIDDEN") {
              return { aborted: true };
            }
            if (handled === "SERVER_OR_OTHER" && !firstServerFailure) {
              firstServerFailure = extractApiErrorMessage(dashErr, errorFallbackMsg);
            }
            if (requestId === requestCounterRef.current) {
              onReset();
            }
            return { aborted: false };
          }
        };

        // /analytics/overview
        if (anOverviewSettled.status === "fulfilled") {
          setAnalyticsOverview(anOverviewSettled.value?.data || null);
        } else {
          setAnalyticsOverview(null);
          await inspectError(anOverviewSettled.reason, { allow404Fallback: true });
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
          await inspectError(allDeptsSettled.reason, { allow404Fallback: true });
        }

        // Lazy /dashboard/overview fallback only if /analytics/overview or /analytics/departments returned 404
        const needsDashboardOverviewFallback =
          (anOverviewSettled.status === "rejected" &&
            anOverviewSettled.reason?.status === 404) ||
          (allDeptsSettled.status === "rejected" &&
            allDeptsSettled.reason?.status === 404);

        if (needsDashboardOverviewFallback) {
          const { aborted } = await loadFallback(
            getDashboardOverviewApi,
            setDashboardOverview,
            () => setDashboardOverview(null),
            "Failed to load institutional analytics data."
          );
          if (aborted) return;
        } else {
          setDashboardOverview(null);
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
            await inspectError(scopedDeptSettled.reason, { allow404Fallback: true });

            if (scopedDeptSettled.reason?.status === 404) {
              const { aborted } = await loadFallback(
                () => getDashboardDepartmentOverviewApi(deptId),
                setDashboardDeptFallback,
                () => setDashboardDeptFallback(null),
                "Failed to load department metrics."
              );
              if (aborted) return;
            } else {
              setDashboardDeptFallback(null);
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
          await inspectError(monthlySettled.reason, { allow404Fallback: true });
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
          await inspectError(companiesSettled.reason, { allow404Fallback: true });
        }

        // /analytics/yearly
        if (!rangeError && yearlyReqId === yearlyRequestCounterRef.current) {
          if (yearlySettled.status === "fulfilled") {
            setYearlyAnalytics(
              Array.isArray(yearlySettled.value?.data)
                ? yearlySettled.value.data
                : []
            );
          } else {
            setYearlyAnalytics(null);
            await inspectError(yearlySettled.reason, { allow404Fallback: true });
          }
        }

        if (requestId !== requestCounterRef.current) return;

        setLoadedScope({
          academicYear: activeFilters.academicYear,
          departmentId: activeFilters.departmentId,
          companyId: activeFilters.companyId,
        });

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

  const fetchYearlyOnly = useCallback(
    async (activeFilters) => {
      const yearlyReqId = ++yearlyRequestCounterRef.current;
      const rangeError = validateYearRange(
        activeFilters.fromYear,
        activeFilters.toYear
      );
      setValidationError(rangeError);
      setServerError(null);

      if (rangeError) {
        setYearlyAnalytics([]);
        setIsYearlyLoading(false);
        return;
      }

      setIsYearlyLoading(true);
      try {
        const res = await getAnalyticsYearlyApi({
          fromYear: activeFilters.fromYear,
          toYear: activeFilters.toYear,
          departmentId: activeFilters.departmentId || undefined,
        });
        if (yearlyReqId !== yearlyRequestCounterRef.current) return;
        setYearlyAnalytics(Array.isArray(res?.data) ? res.data : []);
      } catch (err) {
        if (yearlyReqId !== yearlyRequestCounterRef.current) return;
        const handled = await handleHttpError(err);
        if (handled === "AUTH_REDIRECT" || handled === "FORBIDDEN") return;
        if (handled === "SERVER_OR_OTHER" && err?.status !== 404) {
          setServerError(
            extractApiErrorMessage(err, "Failed to load yearly progression data.")
          );
        }
        setYearlyAnalytics(null);
      } finally {
        if (yearlyReqId === yearlyRequestCounterRef.current) {
          setIsYearlyLoading(false);
        }
      }
    },
    [handleHttpError]
  );

  // Initial load with mount race-condition guard
  useEffect(() => {
    let active = true;
    (async () => {
      const { ok, refError } = await loadReferenceLists();
      if (!active) return;
      if (ok && requestCounterRef.current === 0) {
        await fetchAnalytics(DEFAULT_FILTERS, { initialRefError: refError });
      } else if (!ok) {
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
    if (field === "academicYear") {
      onSeasonChange?.(value);
    }
    if (field === "fromYear" || field === "toYear") {
      fetchYearlyOnly(nextFilters);
      return;
    }
    fetchAnalytics(nextFilters, { background: true });
  };

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    onSeasonChange?.(DEFAULT_FILTERS.academicYear);
    fetchAnalytics(DEFAULT_FILTERS, { background: true });
  };

  const handleRefresh = async () => {
    let refError = null;
    if (departments.length === 0 || companies.length === 0) {
      const refResult = await loadReferenceLists();
      if (!refResult.ok) return;
      refError = refResult.refError;
    }
    await fetchAnalytics(filters, {
      background: true,
      initialRefError: refError,
    });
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

  const hasDept = Boolean(filters.departmentId);
  const hasCompany = Boolean(filters.companyId);

  const isBranchMatrixFallback =
    !Array.isArray(allBranchesAnalytics) &&
    Array.isArray(dashboardOverview?.departmentSummaries);

  const isCohortFallback =
    (hasDept && !scopedDepartmentKpi && Boolean(dashboardDeptFallback)) ||
    (!hasDept && !analyticsOverview && Boolean(dashboardOverview));

  const scopeSummary = useMemo(() => {
    const branchPart = selectedDepartment
      ? selectedDepartment.code || selectedDepartment.name
      : "All Branches";

    if (isCohortFallback || isBranchMatrixFallback) {
      return `Showing live metrics for ${branchPart} · All-Time (Live)`;
    }

    if (selectedCompany) {
      return `Showing ${branchPart} · AY ${filters.academicYear} (Company "${selectedCompany.name}" scoped to Monthly, Recruiters & CTC; Placement Rate, Branch Matrix & Yearly remain branch/season-wide)`;
    }

    return `Showing scoped metrics for ${branchPart} · AY ${filters.academicYear}`;
  }, [
    selectedDepartment,
    selectedCompany,
    filters.academicYear,
    isCohortFallback,
    isBranchMatrixFallback,
  ]);

  // All 8 branches for BranchMatrixPanel (/analytics/departments first, /dashboard/overview fallback)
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
    const activeScopedCompanies = Array.isArray(companiesAnalytics)
      ? companiesAnalytics.filter(
          (c) => (c.totalDrives || 0) > 0 || (c.studentsSelected || 0) > 0
        )
      : null;

    const activeCompanyRow =
      hasCompany && activeScopedCompanies && activeScopedCompanies.length > 0
        ? activeScopedCompanies[0]
        : hasCompany && Array.isArray(companiesAnalytics) && companiesAnalytics.length > 0
        ? companiesAnalytics[0]
        : null;

    // Base cohort metrics (guarded so department mode never falls through to college-wide totals)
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
    } else if (!hasDept && analyticsOverview) {
      baseCohort = {
        totalStudents: analyticsOverview.totalStudents,
        placedStudents: analyticsOverview.placedStudents,
        notPlacedStudents: analyticsOverview.notPlacedStudents,
        placementPercentage: analyticsOverview.placementPercentage,
        averagePackageLPA: analyticsOverview.averagePackageLPA,
        highestPackageLPA: analyticsOverview.highestPackageLPA,
      };
    } else if (!hasDept && dashboardOverview) {
      baseCohort = {
        totalStudents: dashboardOverview.totalStudents,
        placedStudents: dashboardOverview.placedStudents,
        notPlacedStudents: dashboardOverview.unplacedStudents,
        placementPercentage: dashboardOverview.placementPercentage,
        averagePackageLPA: dashboardOverview.averagePackage,
        highestPackageLPA: dashboardOverview.highestPackage,
      };
    }

    // Participating companies / filtered recruiter count (matches TopRecruitersTable)
    let participatingCompanies = null;
    let recruitersSubtext = "Across selected scope";

    if (activeScopedCompanies !== null) {
      participatingCompanies = activeScopedCompanies.length;
      recruitersSubtext = hasDept
        ? `With drives/selections (${selectedDepartment?.code || selectedDepartment?.name || "Branch"})`
        : hasCompany
        ? `Selected recruiter (${filters.academicYear})`
        : `Active in AY ${filters.academicYear}`;
    } else if (hasDept || hasCompany) {
      participatingCompanies = null;
      recruitersSubtext = "Unavailable in fallback mode";
    } else if (companies.length > 0) {
      participatingCompanies = companies.length;
      recruitersSubtext = "All-time active companies";
    }

    // Season / Scoped / Active Drives count
    const ongoing = dashboardOverview?.ongoingDrives ?? 0;
    const upcoming = dashboardOverview?.upcomingDrives ?? 0;
    let drivesLabel = "Season Drives";
    let drivesCount = null;
    let drivesSubtext = "Placement drive schedule";

    if (hasDept || hasCompany) {
      drivesLabel = "Scoped Drives";
      if (activeScopedCompanies !== null) {
        drivesCount = activeScopedCompanies.reduce(
          (sum, c) => sum + (c.totalDrives || 0),
          0
        );
        drivesSubtext = `AY ${filters.academicYear} drives in scope`;
      } else {
        drivesCount = null;
        drivesSubtext = "Unavailable in fallback mode";
      }
    } else if (analyticsOverview?.totalDrives !== undefined) {
      drivesLabel = "Season Drives";
      drivesCount = analyticsOverview.totalDrives;
      drivesSubtext = `Total drives in AY ${filters.academicYear}`;
    } else if (dashboardOverview) {
      drivesLabel = "Active Drives";
      drivesCount = ongoing + upcoming;
      drivesSubtext = `${ongoing} ongoing · ${upcoming} upcoming (All-Time)`;
    }

    // Top recruiter label for Highest CTC subtext
    const topEarner =
      activeScopedCompanies && activeScopedCompanies.length > 0
        ? [...activeScopedCompanies]
            .filter((c) => (c.highestPackageLPA || 0) > 0)
            .sort((a, b) => (b.highestPackageLPA || 0) - (a.highestPackageLPA || 0))[0]
        : null;

    const branchLabel = selectedDepartment
      ? selectedDepartment.code || selectedDepartment.name
      : "All Branches";
    const periodLabel = isCohortFallback
      ? "All-Time (Live)"
      : filters.academicYear;

    const averagePackageLPA = activeCompanyRow
      ? activeCompanyRow.averagePackageLPA
      : baseCohort?.averagePackageLPA ?? null;

    const highestPackageLPA = activeCompanyRow
      ? activeCompanyRow.highestPackageLPA
      : baseCohort?.highestPackageLPA ?? null;

    return {
      totalStudents: baseCohort?.totalStudents ?? null,
      placedStudents: baseCohort?.placedStudents ?? null,
      notPlacedStudents: baseCohort?.notPlacedStudents ?? null,
      placementPercentage: baseCohort?.placementPercentage ?? null,
      averagePackageLPA,
      highestPackageLPA,
      averageSubtext:
        activeCompanyRow && !isCohortFallback
          ? `${activeCompanyRow.companyName} · ${filters.academicYear}`
          : `${branchLabel} · ${periodLabel}`,
      highestSubtext:
        activeCompanyRow && !isCohortFallback
          ? `${activeCompanyRow.companyName} · ${filters.academicYear}`
          : topEarner && !isCohortFallback
          ? `${topEarner.companyName} · ${filters.academicYear}`
          : `Confirmed & selected (${periodLabel})`,
      participatingCompanies,
      isFilteredRecruiters: hasDept || hasCompany,
      recruitersSubtext,
      drivesLabel,
      drivesCount,
      drivesSubtext,
    };
  }, [
    hasDept,
    hasCompany,
    filters.academicYear,
    companiesAnalytics,
    scopedDepartmentKpi,
    dashboardDeptFallback,
    analyticsOverview,
    dashboardOverview,
    companies.length,
    selectedDepartment,
    isCohortFallback,
  ]);

  const isKpiScopePending =
    isRefreshing &&
    (loadedScope.academicYear !== filters.academicYear ||
      loadedScope.departmentId !== filters.departmentId ||
      loadedScope.companyId !== filters.companyId);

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

      {/* 5 Scoped KPI Cards */}
      <AnalyticsKpiStrip kpis={kpis} isLoading={isLoading || isKpiScopePending} />

      {/* Middle Row: All-Branch Matrix + Monthly Momentum SVG Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <BranchMatrixPanel
          branches={branchRows}
          academicYear={filters.academicYear}
          selectedDepartmentId={filters.departmentId}
          isFallback={isBranchMatrixFallback}
          isLoading={isLoading}
        />

        <MonthlyMomentumChart
          monthlyData={monthlyAnalytics}
          isLoading={isLoading}
        />
      </div>

      {/* Bottom Row: Top Recruiting Partners + Multi-Year Progression */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7">
          <TopRecruitersTable
            companies={companiesAnalytics}
            isLoading={isLoading}
          />
        </div>
        <div className="lg:col-span-5">
          <YearlyProgressionPanel
            yearlyData={yearlyAnalytics}
            fromYear={filters.fromYear}
            toYear={filters.toYear}
            validationError={validationError}
            isLoading={isLoading || isYearlyLoading}
          />
        </div>
      </div>
    </div>
  );
}
