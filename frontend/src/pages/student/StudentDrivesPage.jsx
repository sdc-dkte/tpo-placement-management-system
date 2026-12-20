
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion as Motion } from 'framer-motion';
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
  Search,
  X,
  ShieldCheck,
  Info,
} from 'lucide-react';

import { getMyPlacementDrivesApi } from '../../api/students';
import { DRIVE_STATUS_META, formatCTC } from '../../utils/drives';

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
  const formatted = formatCTC(value);
  return formatted === '—' ? 'Not disclosed' : formatted;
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
          ? 'Eligible · TPO Exception'
          : 'Eligible'
        : 'Not Eligible'}
    </span>
  );
}

function DriveStatusBadge({ status }) {
  const statusMeta = DRIVE_STATUS_META[status];
  if (!statusMeta) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${statusMeta.badgeClass}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
      {statusMeta.label}
    </span>
  );
}

function DriveCard({ drive, onOpenDetails }) {
  const isEligible = drive.eligibility?.isEligible === true;
  const isExceptionApproved = drive.eligibility?.isExceptionApproved === true;

  const reasons = Array.isArray(drive.eligibility?.reasons)
    ? drive.eligibility.reasons
    : [];
  const failedCriteria = Array.isArray(drive.eligibility?.failedCriteria)
    ? drive.eligibility.failedCriteria
    : [];

  return (
    <Motion.article
      whileHover={{ y: -2 }}
      transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
      className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md hover:border-gray-300"
    >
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
                <DriveStatusBadge status={drive.status} />
              </div>

              {drive.title && (
                <p className="text-xs font-medium text-gray-500 mt-0.5">
                  {drive.title}
                </p>
              )}

              <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-600">
                <BriefcaseBusiness
                  size={16}
                  className="shrink-0"
                  aria-hidden="true"
                />
                {drive.jobRole?.title || 'Role to be announced'}
                {drive.jobRole?.domain ? ` · ${drive.jobRole.domain}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <EligibilityBadge
              isEligible={isEligible}
              isExceptionApproved={isExceptionApproved}
            />
            <button
              type="button"
              onClick={() => onOpenDetails(drive)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              <Info size={14} aria-hidden="true" />
              <span>Details</span>
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 border-t border-gray-100 pt-5 sm:grid-cols-3">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-50">
              <IndianRupee size={16} className="text-gray-500" aria-hidden="true" />
            </div>

            <div>
              <p className="text-xs text-gray-500">Package / CTC</p>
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
              <p className="text-xs text-gray-500">Drive Date</p>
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
              <p className="text-xs text-gray-500">Venue</p>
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
    </Motion.article>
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

function DriveDetailsModal({ drive, onClose }) {
  useEffect(() => {
    if (!drive) return undefined;
    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [drive, onClose]);

  if (!drive) return null;

  const isEligible = drive.eligibility?.isEligible === true;
  const isExceptionApproved = drive.eligibility?.isExceptionApproved === true;
  const exception = drive.eligibility?.exception;
  const reasons = Array.isArray(drive.eligibility?.reasons)
    ? drive.eligibility.reasons
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drive-details-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-gray-200 bg-white shadow-xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="drive-details-title" className="text-lg font-bold text-gray-900">
                {drive.title || drive.company?.name || 'Placement Drive Details'}
              </h2>
              <DriveStatusBadge status={drive.status} />
            </div>
            <p className="mt-1 text-sm text-gray-600">
              {drive.company?.name || 'Company'} · {drive.jobRole?.title || 'Role to be announced'}
              {drive.jobRole?.domain ? ` (${drive.jobRole.domain})` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drive details"
            className="rounded p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <EligibilityBadge
              isEligible={isEligible}
              isExceptionApproved={isExceptionApproved}
            />
          </div>

          <dl className="grid grid-cols-1 gap-4 rounded-xl border border-gray-200 bg-gray-50 p-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-gray-500">Package / CTC</dt>
              <dd className="mt-1 text-sm font-bold text-gray-900 tabular-nums">
                {formatPackage(drive.packageLPA)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Drive Date</dt>
              <dd className="mt-1 text-sm font-semibold text-gray-900">
                {formatDate(drive.driveDate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Application Deadline</dt>
              <dd className="mt-1 text-sm font-semibold text-gray-900">
                {formatDate(drive.applicationDeadline)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-gray-500">Venue</dt>
              <dd className="mt-1 text-sm font-semibold text-gray-900">
                {drive.venue || 'To be announced'}
              </dd>
            </div>
          </dl>

          <div className="rounded-xl border border-gray-200 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
              Hiring Process
            </h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-gray-700">
              {drive.hiringProcess || 'To be announced'}
            </p>
          </div>

          {isExceptionApproved && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
                <ShieldCheck size={16} />
                <span>TPO Eligibility Exception Approved</span>
              </div>
              {exception?.reasonCode && (
                <p className="text-xs text-amber-800">
                  Reason: {exception.reasonCode}
                  {exception.reasonDetails ? ` — ${exception.reasonDetails}` : ''}
                </p>
              )}
              {exception?.approvedAt && (
                <p className="text-[11px] text-amber-700">
                  Approved on {formatDate(exception.approvedAt)}
                </p>
              )}
            </div>
          )}

          {reasons.length > 0 && (
            <div className={`rounded-xl border p-4 ${isEligible ? 'border-amber-200 bg-amber-50/70' : 'border-rose-100 bg-rose-50'}`}>
              <h3 className={`text-xs font-bold uppercase tracking-wider ${isEligible ? 'text-amber-900' : 'text-rose-800'}`}>
                {isEligible ? 'Waived Criteria Notes' : 'Eligibility Requirements Not Met'}
              </h3>
              <ul className={`mt-2 list-disc space-y-1 pl-5 text-xs ${isEligible ? 'text-amber-800' : 'text-rose-700'}`}>
                {reasons.map((reason, index) => {
                  const message =
                    typeof reason === 'string'
                      ? reason
                      : reason?.message || reason?.reason || 'Eligibility requirement not met';
                  return <li key={`${index}-${message}`}>{message}</li>;
                })}
              </ul>
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-gray-200 px-6 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-gray-900 px-4 py-2 text-xs font-semibold text-white hover:bg-gray-800"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default function StudentDrivesPage() {
  const [drives, setDrives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterTab, setFilterTab] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDrive, setSelectedDrive] = useState(null);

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

  const notEligibleCount = drives.length - eligibleCount;

  const filteredDrives = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return [...drives]
      .sort((a, b) => getSortableDate(a.driveDate) - getSortableDate(b.driveDate))
      .filter((drive) => {
        const isEligible = drive.eligibility?.isEligible === true;
        if (filterTab === 'ELIGIBLE' && !isEligible) return false;
        if (filterTab === 'NOT_ELIGIBLE' && isEligible) return false;

        if (!query) return true;
        const haystack = [
          drive.title,
          drive.company?.name,
          drive.jobRole?.title,
          drive.jobRole?.domain,
          drive.venue,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(query);
      });
  }, [drives, filterTab, searchQuery]);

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
        <div className="mb-3 flex items-center gap-2 text-xs text-gray-500">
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
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2
              id="opportunities-heading"
              className="text-lg font-bold text-gray-900"
            >
              Available Opportunities
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Showing {filteredDrives.length} of {drives.length} {drives.length === 1 ? 'drive' : 'drives'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap max-w-full rounded-lg border border-gray-200 bg-white p-1" role="tablist" aria-label="Filter drives by eligibility">
              {[
                { id: 'ALL', label: `All (${drives.length})` },
                { id: 'ELIGIBLE', label: `Eligible (${eligibleCount})` },
                { id: 'NOT_ELIGIBLE', label: `Not Eligible (${notEligibleCount})` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={filterTab === tab.id}
                  onClick={() => setFilterTab(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    filterTab === tab.id
                      ? 'bg-[#111827] text-white'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-auto">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search company or role..."
                aria-label="Search placement drives"
                className="w-full sm:w-56 rounded-lg border border-gray-200 bg-white pl-8 pr-3 py-1.5 text-xs text-gray-900 placeholder:text-gray-400 focus:border-gray-900 focus:outline-none"
              />
            </div>
          </div>
        </div>

        {filteredDrives.length > 0 ? (
          <div className="space-y-4">
            {filteredDrives.map((drive, index) => (
              <DriveCard
                key={drive.driveId ?? `${drive.company?.name ?? 'drive'}-${index}`}
                drive={drive}
                onOpenDetails={setSelectedDrive}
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
              {drives.length === 0 ? 'No placement drives available' : 'No drives match your current filter'}
            </h3>

            <p className="mx-auto mt-2 max-w-md text-sm text-gray-500">
              {drives.length === 0
                ? 'There are currently no published placement drives. Please check again later for new opportunities.'
                : 'Try switching the eligibility tab or clearing your search query.'}
            </p>

            {drives.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilterTab('ALL');
                  setSearchQuery('');
                }}
                className="mt-4 inline-flex items-center rounded-lg border border-gray-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
              >
                Reset Filters
              </button>
            )}
          </div>
        )}
      </section>

      <DriveDetailsModal
        drive={selectedDrive}
        onClose={() => setSelectedDrive(null)}
      />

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
