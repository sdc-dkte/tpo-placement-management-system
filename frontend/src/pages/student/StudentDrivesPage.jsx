import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  Building2,
  BriefcaseBusiness,
  MapPin,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Clock,
  RefreshCw,
  Users,
} from 'lucide-react';

import { getMyPlacementDrivesApi } from '../../api/students';
import { DRIVE_STATUS_META } from '../../utils/drives';

function formatDate(date) {
  if (!date) return 'Date to be announced';

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return 'Date to be announced';
  }

  return parsedDate.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getSortableDate(date) {
  if (!date) return Infinity;

  const timestamp = new Date(date).getTime();

  return Number.isNaN(timestamp) ? Infinity : timestamp;
}

function formatPackage(value) {
  if (value === null || value === undefined || value === '') {
    return 'Not disclosed';
  }

  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return String(value);
  }

  return `₹${amount.toFixed(2)} LPA`;
}

function EligibilityBadge({ isEligible, isExceptionApproved }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${isEligible
        ? 'bg-emerald-50 text-emerald-700'
        : 'bg-rose-50 text-rose-700'
        }`}
    >
      {isEligible ? (
        <CheckCircle2 size={14} aria-hidden="true" />
      ) : (
        <AlertCircle size={14} aria-hidden="true" />
      )}

      {isEligible
        ? isExceptionApproved
          ? 'Eligible · TPO exception'
          : 'Eligible'
        : 'Not Eligible'}
    </span>
  );
}

function DriveCard({ drive }) {
  const isEligible = drive.eligibility?.isEligible === true;
  const isExceptionApproved = drive.eligibility?.isExceptionApproved === true;

  const reasons = Array.isArray(drive.eligibility?.reasons)
    ? drive.eligibility.reasons
    : [];
  const failedCriteria = Array.isArray(drive.eligibility?.failedCriteria)
    ? drive.eligibility.failedCriteria
    : [];
  const statusMeta = DRIVE_STATUS_META[drive.status];

  return (
    <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md">
      <div className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gray-100">
              <Building2
                size={24}
                className="text-gray-600"
                aria-hidden="true"
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-gray-900">
                  {drive.company?.name || 'Company to be announced'}
                </h2>
                {statusMeta && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusMeta.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                    {statusMeta.label}
                  </span>
                )}
              </div>

              <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-600">
                <BriefcaseBusiness
                  size={16}
                  className="shrink-0"
                  aria-hidden="true"
                />
                {drive.jobRole?.title || 'Role to be announced'}
              </p>
            </div>
          </div>

          <EligibilityBadge
            isEligible={isEligible}
            isExceptionApproved={isExceptionApproved}
          />
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 border-t border-gray-100 pt-5 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-50">
              <IndianRupee size={16} className="text-gray-500" aria-hidden="true" />
            </div>

            <div>
              <p className="text-xs text-gray-400">Package / CTC</p>
              <p className="mt-1 text-sm font-bold text-gray-900 tabular-nums">
                {formatPackage(drive.packageLPA)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-50">
              <CalendarDays size={16} className="text-gray-500" aria-hidden="true" />
            </div>

            <div>
              <p className="text-xs text-gray-400">Drive Date</p>
              <p className="mt-1 text-sm font-semibold text-gray-900">
                {formatDate(drive.driveDate)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-50">
              <MapPin size={16} className="text-gray-500" aria-hidden="true" />
            </div>

            <div className="min-w-0">
              <p className="text-xs text-gray-400">Venue</p>
              <p className="mt-1 break-words text-sm font-semibold text-gray-900">
                {drive.venue || 'To be announced'}
              </p>
            </div>
          </div>
        </div>

        {isEligible && isExceptionApproved && (
          <p className="mt-4 rounded-lg border border-emerald-100 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
            TPO approval applies to this drive only.
            {failedCriteria.length > 0
              ? ` Waived checks: ${failedCriteria.join(' ')}`
              : ''}
          </p>
        )}

        {!isEligible && reasons.length > 0 && (
          <div className="mt-5 rounded-lg border border-rose-100 bg-rose-50 p-4">
            <div className="mb-2 flex items-center gap-2">
              <AlertCircle
                size={16}
                className="text-rose-600"
                aria-hidden="true"
              />

              <h3 className="text-sm font-semibold text-rose-800">
                Eligibility requirements not met
              </h3>
            </div>

            <ul className="list-disc space-y-1 pl-5">
              {reasons.map((reason, index) => {
                const message =
                  typeof reason === 'string'
                    ? reason
                    : reason?.message ||
                    reason?.reason ||
                    'Eligibility requirement not met';

                return (
                  <li key={`${index}-${message}`} className="text-xs text-rose-700">
                    {message}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {!isEligible && reasons.length === 0 && (
          <p className="mt-4 text-xs text-gray-500">
            Your eligibility requirements are not satisfied for this drive.
            Contact the Training &amp; Placement Cell if you need clarification.
          </p>
        )}
      </div>
    </article>
  );
}

function SummaryCard({ title, value, icon: Icon, iconClass, valueClass }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${iconClass}`}>
          {React.createElement(Icon, {
            size: 20,
            'aria-hidden': true,
          })}
        </div>

        <div>
          <p className="text-xs text-gray-500">{title}</p>
          <p className={`text-xl font-bold tabular-nums ${valueClass}`}>
            {value}
          </p>
        </div>
      </div>
    </div>
  );
}

export default function StudentDrivesPage() {
  const [drives, setDrives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isMountedRef = useRef(false);

  const loadDrives = useCallback(async () => {
    try {
      if (isMountedRef.current) {
        setLoading(true);
        setError('');
      }

      const response = await getMyPlacementDrivesApi();

      if (!response?.success || !Array.isArray(response.data)) {
        throw new Error(
          response?.message || 'Unable to load placement drives.'
        );
      }

      if (isMountedRef.current) {
        setDrives(response.data);
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(
          err?.message ||
          'Something went wrong while loading placement drives.'
        );
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    loadDrives();

    return () => {
      isMountedRef.current = false;
    };
  }, [loadDrives]);

  const eligibleCount = drives.filter(
    (drive) => drive.eligibility?.isEligible === true
  ).length;

  const sortedDrives = [...drives].sort(
    (a, b) => getSortableDate(a.driveDate) - getSortableDate(b.driveDate)
  );

  if (loading) {
    return (
      <div
        className="flex min-h-[50vh] flex-col items-center justify-center gap-3"
        role="status"
        aria-live="polite"
      >
        <RefreshCw
          size={28}
          className="animate-spin text-gray-400"
          aria-hidden="true"
        />

        <p className="text-sm text-gray-500">
          Loading placement drives...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-2xl rounded-xl border border-rose-200 bg-white p-6 text-center">
        <AlertCircle
          size={36}
          className="mx-auto mb-3 text-rose-500"
          aria-hidden="true"
        />

        <h2 className="font-bold text-gray-900">
          Unable to load placement drives
        </h2>

        <p className="mt-2 text-sm text-gray-600">{error}</p>

        <button
          type="button"
          onClick={loadDrives}
          disabled={loading}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw size={16} aria-hidden="true" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Page Header */}
      <section aria-labelledby="drives-heading">
        <div className="mb-3 flex items-center gap-2 text-xs text-gray-400">
          <span>Student Portal</span>
          <span aria-hidden="true">/</span>
          <span className="text-gray-600">Placement Drives</span>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1
              id="drives-heading"
              className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl"
            >
              Placement Drives
            </h1>

            <p className="mt-2 text-sm text-gray-500">
              Explore campus recruitment opportunities and check your
              eligibility.
            </p>
          </div>

          <button
            type="button"
            onClick={loadDrives}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw size={16} aria-hidden="true" />
            Refresh
          </button>
        </div>
      </section>

      {/* Summary */}
      <section
        aria-label="Placement drive summary"
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      >
        <SummaryCard
          title="Total Drives"
          value={drives.length}
          icon={BriefcaseBusiness}
          iconClass="bg-gray-100 text-gray-600"
          valueClass="text-gray-900"
        />

        <SummaryCard
          title="Eligible Drives"
          value={eligibleCount}
          icon={CheckCircle2}
          iconClass="bg-emerald-50 text-emerald-600"
          valueClass="text-emerald-700"
        />

        <SummaryCard
          title="Not Eligible"
          value={drives.length - eligibleCount}
          icon={Users}
          iconClass="bg-amber-50 text-amber-700"
          valueClass="text-gray-900"
        />
      </section>

      {/* Drives List */}
      <section aria-labelledby="opportunities-heading">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2
            id="opportunities-heading"
            className="text-lg font-bold text-gray-900"
          >
            Available Opportunities
          </h2>

          <span className="text-xs text-gray-500">
            {drives.length} {drives.length === 1 ? 'drive' : 'drives'}
          </span>
        </div>

        {sortedDrives.length > 0 ? (
          <div className="space-y-4">
            {sortedDrives.map((drive, index) => (
              <DriveCard
                key={drive.driveId ?? `${drive.company?.name ?? 'drive'}-${index}`}
                drive={drive}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-gray-200 bg-white p-10 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-gray-50">
              <Clock
                size={28}
                className="text-gray-400"
                aria-hidden="true"
              />
            </div>

            <h3 className="font-bold text-gray-900">
              No placement drives available
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              There are currently no published placement drives. Please
              check again later for new opportunities.
            </p>
          </div>
        )}
      </section>

      {/* Footer Note */}
      <aside className="rounded-xl border border-gray-200 bg-gray-100 p-4">
        <p className="text-xs leading-relaxed text-gray-600">
          <strong>Important:</strong> Eligibility information is calculated
          and provided by the placement system. Please contact the Training
          &amp; Placement Cell if you believe your eligibility information
          is incorrect.
        </p>
      </aside>
    </div>
  );
}
