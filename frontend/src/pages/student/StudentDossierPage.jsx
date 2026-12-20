
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Link } from 'react-router-dom';

import {
  GraduationCap,
  UserRound,
  ShieldCheck,
  BookOpen,
  CalendarDays,
  Building2,
  BriefcaseBusiness,
  TrendingUp,
  AlertCircle,
  CheckCircle2,
  Clock,
  LockKeyhole,
  RefreshCw,
  ArrowRight,
  MapPin,
  Award,
} from 'lucide-react';

import { useAuth } from '../../context/useAuth';

import {
  getMyStudentProfileApi,
  getMyPlacementDrivesApi,
  uploadMyResumeApi,
} from '../../api/students';

const MAX_RESUME_SIZE = 5 * 1024 * 1024;

function formatValue(value, suffix = '') {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  return `${value}${suffix}`;
}

function formatCTC(value) {
  if (value === null || value === undefined || value === '') {
    return '—';
  }

  const amount = Number(value);

  return Number.isFinite(amount)
    ? `₹${amount.toFixed(2)} LPA`
    : '—';
}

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

function getInitials(name) {
  if (!name || typeof name !== 'string') return 'ST';

  return name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

function AcademicCard({ icon: Icon, label, value, description }) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-medium text-gray-500">
          {label}
        </span>

        <div className="w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center">
          {React.createElement(Icon, {
            className: 'w-4 h-4 text-gray-500',
          })}
        </div>
      </div>

      <p className="text-2xl font-bold text-gray-900 tabular-nums">
        {value}
      </p>

      {description && (
        <p className="text-xs text-gray-400 mt-1">
          {description}
        </p>
      )}
    </div>
  );
}

function DriveCard({ drive }) {
  const eligible = drive.eligibility?.isEligible === true;

  const reasons = Array.isArray(drive.eligibility?.reasons)
    ? drive.eligibility.reasons
    : [];

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-lg bg-gray-100 flex items-center justify-center shrink-0">
            <Building2 className="w-5 h-5 text-gray-600" />
          </div>

          <div className="min-w-0">
            <h3 className="font-bold text-gray-900">
              {drive.company?.name || 'Company'}
            </h3>

            <p className="text-sm text-gray-600 mt-0.5">
              {drive.jobRole?.title || 'Role to be announced'}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-full w-fit ${eligible
            ? 'bg-emerald-50 text-emerald-700'
            : 'bg-rose-50 text-rose-700'
            }`}
        >
          {eligible ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5" />
          )}

          {eligible ? 'Eligible' : 'Not Eligible'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5 pt-4 border-t border-gray-100">
        <div>
          <p className="text-xs text-gray-400 mb-1">CTC</p>
          <p className="text-sm font-bold text-gray-900 tabular-nums">
            {formatCTC(drive.packageLPA)}
          </p>
        </div>

        <div>
          <p className="text-xs text-gray-400 mb-1">Drive Date</p>
          <p className="text-sm font-semibold text-gray-800">
            {formatDate(drive.driveDate)}
          </p>
        </div>

        <div>
          <p className="text-xs text-gray-400 mb-1">Venue</p>
          <p className="text-sm font-semibold text-gray-800 flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 text-gray-400 shrink-0" />
            <span className="truncate">
              {drive.venue || 'To be announced'}
            </span>
          </p>
        </div>
      </div>

      {!eligible && reasons.length > 0 && (
        <div className="mt-4 bg-rose-50 border border-rose-100 rounded-lg p-3">
          <p className="text-xs font-semibold text-rose-800 mb-1">
            Eligibility information
          </p>

          <ul className="list-disc pl-4 space-y-1">
            {reasons.map((reason, index) => {
              const message =
                typeof reason === 'string'
                  ? reason
                  : reason?.message ||
                  reason?.reason ||
                  'Eligibility requirement not met';

              return (
                <li key={`${drive.driveId}-reason-${index}`} className="text-xs text-rose-700">
                  {message}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function ResumeUploadCard() {
  const fileInputRef = useRef(null);
  const uploadInProgressRef = useRef(false);
  const isMountedRef = useRef(false);

  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0];

    setMessage('');
    setError('');
    setFile(null);

    if (!selectedFile) return;

    const isPdf =
      selectedFile.type === 'application/pdf' ||
      selectedFile.name.toLowerCase().endsWith('.pdf');

    if (!isPdf) {
      setError('Only PDF files are allowed.');
      event.target.value = '';
      return;
    }

    if (selectedFile.size === 0) {
      setError('The selected file is empty.');
      event.target.value = '';
      return;
    }

    if (selectedFile.size > MAX_RESUME_SIZE) {
      setError('Resume must not exceed 5 MB.');
      event.target.value = '';
      return;
    }

    setFile(selectedFile);
  };

  const handleUpload = async () => {
    if (!file || uploadInProgressRef.current) return;

    uploadInProgressRef.current = true;

    try {
      setUploading(true);
      setError('');
      setMessage('');

      const response = await uploadMyResumeApi(file);

      if (response?.success !== true) {
        throw new Error(
          response?.message || 'Resume upload failed.'
        );
      }

      if (!isMountedRef.current) return;

      setMessage(
        response.message || 'Resume uploaded successfully.'
      );

      setFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err) {
      if (isMountedRef.current) {
        setError(err?.message || 'Unable to upload resume.');
      }
    } finally {
      uploadInProgressRef.current = false;

      if (isMountedRef.current) {
        setUploading(false);
      }
    }
  };

  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-2">
        <BookOpen className="w-5 h-5 text-gray-500" />
        <h2 className="font-bold text-gray-900">My Resume</h2>
      </div>

      <p className="text-sm text-gray-500 mb-5">
        Upload your latest resume for campus recruitment opportunities.
      </p>

      <div className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center">
        <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-3">
          <BookOpen className="w-6 h-6 text-gray-500" />
        </div>

        <p className="text-sm font-semibold text-gray-800">
          Select your resume
        </p>

        <p className="text-xs text-gray-400 mt-1">
          PDF format only · Maximum file size 5 MB
        </p>

        <input
          ref={fileInputRef}
          id="student-resume-input"
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleFileChange}
          disabled={uploading}
          aria-label="Choose your resume PDF"
          className="sr-only peer"
        />

        <label
          htmlFor="student-resume-input"
          className="inline-flex items-center justify-center mt-4 px-4 py-2 rounded-lg bg-[#FECC00] text-[#111827] text-sm font-semibold cursor-pointer hover:bg-yellow-400 peer-focus-visible:ring-2 peer-focus-visible:ring-gray-900 peer-focus-visible:ring-offset-2"
        >
          Choose File
        </label>

        {file && (
          <div className="mt-4 text-sm text-gray-700">
            <p className="font-semibold break-all">{file.name}</p>
            <p className="text-xs text-gray-400 mt-1">
              {(file.size / (1024 * 1024)).toFixed(2)} MB
            </p>
          </div>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 text-sm text-rose-600 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </p>
      )}

      {message && (
        <p role="status" aria-live="polite" className="mt-3 text-sm text-emerald-700 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {message}
        </p>
      )}

      <div className="flex justify-end mt-4">
        <button
          type="button"
          onClick={handleUpload}
          disabled={!file || uploading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2 disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {uploading ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Uploading...
            </>
          ) : (
            'Upload Resume'
          )}
        </button>
      </div>
    </section>
  );
}

export default function StudentDossierPage() {
  const { user } = useAuth();

  const isMountedRef = useRef(false);

  const [profile, setProfile] = useState(null);
  const [drives, setDrives] = useState([]);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState('');
  const [drivesError, setDrivesError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setProfileError('');
    setDrivesError('');

    const [profileResult, drivesResult] = await Promise.allSettled([
      Promise.resolve().then(() => getMyStudentProfileApi()),
      Promise.resolve().then(() => getMyPlacementDrivesApi()),
    ]);

    if (!isMountedRef.current) return;

    if (
      profileResult.status === 'fulfilled' &&
      profileResult.value?.success === true &&
      profileResult.value?.data
    ) {
      setProfile(profileResult.value.data);
    } else {
      setProfile(null);

      setProfileError(
        profileResult.status === 'rejected'
          ? profileResult.reason?.message || 'Unable to load student profile.'
          : profileResult.value?.message || 'Unable to load student profile.'
      );
    }

    if (
      drivesResult.status === 'fulfilled' &&
      drivesResult.value?.success === true &&
      Array.isArray(drivesResult.value?.data)
    ) {
      setDrives(drivesResult.value.data);
    } else {
      setDrives([]);

      setDrivesError(
        drivesResult.status === 'rejected'
          ? drivesResult.reason?.message || 'Unable to load placement drives.'
          : drivesResult.value?.message || 'Unable to load placement drives.'
      );
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    isMountedRef.current = true;

    loadDashboard();

    return () => {
      isMountedRef.current = false;
    };
  }, [loadDashboard]);

  const studentName = profile?.name || user?.name || 'Student';
  const isPlaced = profile?.placementStatus === 'SELECTED';

  const departmentName = profile?.department?.name || '—';
  const departmentCode = profile?.department?.code;

  const branch = departmentCode
    ? `${departmentName} (${departmentCode})`
    : departmentName;

  const eligibleDriveCount = drives.filter(
    (drive) => drive.eligibility?.isEligible === true
  ).length;

  const displayedDrives = [...drives]
    .sort((a, b) => {
      const dateA = a.driveDate ? new Date(a.driveDate).getTime() : Infinity;
      const dateB = b.driveDate ? new Date(b.driveDate).getTime() : Infinity;

      const safeDateA = Number.isNaN(dateA) ? Infinity : dateA;
      const safeDateB = Number.isNaN(dateB) ? Infinity : dateB;

      return safeDateA - safeDateB;
    })
    .slice(0, 3);

  const today = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  if (loading) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center gap-3">
        <RefreshCw className="w-7 h-7 text-gray-400 animate-spin" />
        <p className="text-sm text-gray-500">
          Loading your placement dashboard...
        </p>
      </div>
    );
  }

  if (profileError && !profile) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-rose-200 rounded-xl p-6 text-center">
        <AlertCircle className="w-9 h-9 text-rose-500 mx-auto mb-3" />

        <h2 className="font-bold text-gray-900">
          Unable to load your profile
        </h2>

        <p className="text-sm text-gray-600 mt-2">{profileError}</p>

        <button
          type="button"
          onClick={loadDashboard}
          className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Welcome Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-[#111827] text-white p-6 sm:p-8">
        <div className="absolute -right-10 -top-16 w-64 h-64 rounded-full border border-white/10" />
        <div className="absolute -right-2 -top-8 w-44 h-44 rounded-full border border-white/10" />

        {/* Decorative campus-inspired building */}
        <div
          aria-hidden="true"
          className="hidden md:block absolute right-10 bottom-0 w-64 h-48 opacity-20"
        >
          <div className="absolute bottom-0 left-8 right-8 h-32 border-x-4 border-t-4 border-white">
            <div className="absolute -top-8 left-1/2 -translate-x-1/2 w-24 h-8 border-x-4 border-t-4 border-white" />
            <div className="grid grid-cols-4 gap-3 p-4 h-full">
              {Array.from({ length: 12 }).map((_, index) => (
                <div
                  key={index}
                  className="border border-white rounded-sm"
                />
              ))}
            </div>
          </div>

          <div className="absolute bottom-0 left-0 right-0 h-2 bg-white" />
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 h-20 border-x-4 border-t-4 border-white" />
        </div>

        <div className="relative z-10 max-w-2xl">
          <div className="flex items-center gap-2 text-xs text-gray-300 mb-4">
            <CalendarDays className="w-4 h-4" />
            <span>{today}</span>
          </div>

          <p className="text-sm text-gray-300 font-medium">
            DKTE Central Training &amp; Placement Cell
          </p>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-2">
            Welcome, {studentName}!
          </h1>

          <p className="text-sm text-gray-300 mt-3 leading-relaxed max-w-xl">
            Your placement journey starts here. Track your academic
            information, placement status and upcoming campus recruitment
            opportunities.
          </p>

          <div className="flex flex-wrap items-center gap-3 mt-6">
            <span className="inline-flex items-center gap-2 bg-white/10 border border-white/10 rounded-full px-3 py-1.5 text-xs font-medium">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Verified Student
            </span>

            <span className="inline-flex items-center gap-2 bg-white/10 border border-white/10 rounded-full px-3 py-1.5 text-xs font-medium">
              <GraduationCap className="w-4 h-4 text-gray-300" />
              Batch {profile?.graduationYear || '—'}
            </span>
          </div>
        </div>
      </section>

      {/* Profile and Placement Status */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3 mb-5">
            <div className="flex items-center gap-2">
              <UserRound className="w-5 h-5 text-gray-500" />
              <h2 className="font-bold text-gray-900">My Profile</h2>
            </div>

            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
              <ShieldCheck className="w-3.5 h-3.5" />
              Verified
            </span>
          </div>

          <div className="flex items-center gap-4 pb-5 border-b border-gray-100">
            <div className="w-14 h-14 rounded-full bg-gray-100 text-gray-700 flex items-center justify-center text-lg font-bold">
              {getInitials(studentName)}
            </div>

            <div className="min-w-0">
              <h3 className="text-lg font-bold text-gray-900 truncate">
                {studentName}
              </h3>

              <p className="text-sm text-gray-500 truncate">
                {profile?.email || user?.email || '—'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 pt-5">
            <div>
              <p className="text-xs text-gray-400 mb-1">PRN</p>
              <p className="text-sm font-semibold font-mono text-gray-900 tabular-nums">
                {profile?.PRN || '—'}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-400 mb-1">
                Department / Branch
              </p>
              <p className="text-sm font-semibold text-gray-900">
                {branch}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-400 mb-1">
                Graduation Year
              </p>
              <p className="text-sm font-semibold text-gray-900 tabular-nums">
                {profile?.graduationYear || '—'}
              </p>
            </div>

            <div>
              <p className="text-xs text-gray-400 mb-1">
                Student Email
              </p>
              <p className="text-sm font-semibold text-gray-900 break-all">
                {profile?.email || user?.email || '—'}
              </p>
            </div>
          </div>
        </div>

        {/* Placement Status */}
        <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-sm">
          <div className="flex items-center gap-2 mb-5">
            <BriefcaseBusiness className="w-5 h-5 text-gray-500" />
            <h2 className="font-bold text-gray-900">Placement Status</h2>
          </div>

          {isPlaced ? (
            <div>
              <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center mb-4">
                <Award className="w-6 h-6 text-emerald-600" />
              </div>

              <p className="text-lg font-bold text-emerald-700">
                Selected
              </p>

              <p className="text-sm text-gray-600 mt-2 leading-relaxed">
                Your placement record confirms a selection. Congratulations!
              </p>

              <div className="mt-5 p-3 rounded-lg bg-amber-50 border border-amber-100">
                <div className="flex items-start gap-2">
                  <LockKeyhole className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />

                  <p className="text-xs text-amber-900 leading-relaxed">
                    <strong>Clause 4.2:</strong> Your placement profile is
                    locked according to the institute placement policy.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center mb-4">
                <TrendingUp className="w-6 h-6 text-blue-600" />
              </div>

              <p className="text-lg font-bold text-gray-900">
                Not Yet Placed
              </p>

              <p className="text-sm text-gray-600 mt-2 leading-relaxed">
                You are available for eligible campus recruitment drives.
              </p>

              <div className="mt-5 p-3 rounded-lg bg-blue-50 border border-blue-100">
                <p className="text-xs text-blue-800">
                  <strong>{eligibleDriveCount}</strong> currently listed
                  {eligibleDriveCount === 1 ? ' drive is' : ' drives are'}
                  {' '}marked eligible for you.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Academic Information */}
      <section>
        <div className="flex items-center gap-2 mb-4">
          <BookOpen className="w-5 h-5 text-gray-500" />
          <h2 className="text-lg font-bold text-gray-900">
            Academic Information
          </h2>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <AcademicCard
            icon={GraduationCap}
            label="CGPA"
            value={formatValue(profile?.CGPA)}
            description="Current cumulative grade"
          />

          <AcademicCard
            icon={BookOpen}
            label="10th Percentage"
            value={formatValue(profile?.tenthPercentage, '%')}
            description="Secondary education"
          />

          <AcademicCard
            icon={BookOpen}
            label="12th Percentage"
            value={formatValue(profile?.twelfthPercentage, '%')}
            description="Higher secondary"
          />

          <AcademicCard
            icon={AlertCircle}
            label="Active Backlogs"
            value={formatValue(profile?.activeBacklogs)}
            description="Current active backlogs"
          />
        </div>

        <p className="text-xs text-gray-500 mt-3 leading-relaxed">
          <AlertCircle className="w-3.5 h-3.5 inline mr-1 align-text-bottom" />
          Academic information is maintained by the Training &amp; Placement
          Cell. If you notice incorrect information, contact the TPO office
          to request verification and correction.
        </p>
      </section>

      {/* Resume Upload */}
      <ResumeUploadCard />

      {/* Upcoming Drives */}
      <section>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-gray-500" />
              <h2 className="text-lg font-bold text-gray-900">
                Upcoming Placement Drives
              </h2>
            </div>

            <p className="text-xs text-gray-500 mt-1">
              Drive eligibility is provided by the placement system.
            </p>
          </div>

          <Link
            to="/portal/drives"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-700 hover:text-gray-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 rounded"
          >
            View all drives
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {drivesError ? (
          <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />

            <div>
              <p className="text-sm font-semibold text-rose-800">
                Unable to load placement drives
              </p>

              <p className="text-xs text-rose-700 mt-1">
                {drivesError}
              </p>

              <button
                type="button"
                onClick={loadDashboard}
                className="mt-3 text-xs font-semibold text-rose-800 underline underline-offset-2"
              >
                Retry loading dashboard
              </button>
            </div>
          </div>
        ) : displayedDrives.length > 0 ? (
          <div className="space-y-4">
            {displayedDrives.map((drive, index) => (
              <DriveCard
                key={drive.driveId || `drive-${index}`}
                drive={drive}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
            <Clock className="w-8 h-8 text-gray-300 mx-auto mb-3" />

            <h3 className="font-semibold text-gray-800">
              No upcoming drives available
            </h3>

            <p className="text-sm text-gray-500 mt-1">
              New campus recruitment opportunities will appear here when
              published by the Training &amp; Placement Cell.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
