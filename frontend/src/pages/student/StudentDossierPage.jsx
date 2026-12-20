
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
  FileText,
  Download,
  ExternalLink,
  Trash2,
  UploadCloud,
  KeyRound,
  X,
} from 'lucide-react';

import { useAuth } from '../../context/useAuth';

import {
  getMyStudentProfileApi,
  getMyPlacementDrivesApi,
  getMyDocumentsApi,
  uploadMyDocumentApi,
  downloadStudentDocumentApi,
  viewStudentDocumentApi,
  deleteMyDocumentApi,
  changeMyPasswordApi,
} from '../../api/students';

const MAX_DOCUMENT_SIZE = 5 * 1024 * 1024;
const DOCUMENT_TYPES = [
  { value: 'RESUME', label: 'Resume (PDF)' },
  { value: 'TRANSCRIPT', label: 'Transcript / Marksheet' },
  { value: 'CERTIFICATE', label: 'Certificate' },
  { value: 'OTHER', label: 'Other Document' },
];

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

function StudentDocumentsCard() {
  const fileInputRef = useRef(null);
  const uploadInProgressRef = useRef(false);
  const isMountedRef = useRef(false);

  const [documents, setDocuments] = useState([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [documentType, setDocumentType] = useState('RESUME');
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [busyDocId, setBusyDocId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadDocuments = useCallback(async () => {
    setLoadingDocs(true);
    try {
      const response = await getMyDocumentsApi();
      if (!isMountedRef.current) return;
      setDocuments(Array.isArray(response?.documents) ? response.documents : []);
    } catch (err) {
      if (isMountedRef.current) {
        setError(err?.message || 'Unable to load your uploaded documents.');
      }
    } finally {
      if (isMountedRef.current) {
        setLoadingDocs(false);
      }
    }
  }, []);

  useEffect(() => {
    isMountedRef.current = true;
    loadDocuments();

    return () => {
      isMountedRef.current = false;
    };
  }, [loadDocuments]);

  const handleTypeChange = (event) => {
    setDocumentType(event.target.value);
    setFile(null);
    setError('');
    setMessage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileChange = (event) => {
    const selectedFile = event.target.files?.[0];

    setMessage('');
    setError('');
    setFile(null);

    if (!selectedFile) return;

    const lowerName = selectedFile.name.toLowerCase();
    const isPdf = selectedFile.type === 'application/pdf' || lowerName.endsWith('.pdf');
    const isImage =
      selectedFile.type === 'image/jpeg' ||
      selectedFile.type === 'image/png' ||
      lowerName.endsWith('.jpg') ||
      lowerName.endsWith('.jpeg') ||
      lowerName.endsWith('.png');

    if (documentType === 'RESUME' && !isPdf) {
      setError('Only PDF files are allowed for resumes.');
      event.target.value = '';
      return;
    }

    if (documentType !== 'RESUME' && !isPdf && !isImage) {
      setError('Only PDF, JPG, JPEG, and PNG files are allowed.');
      event.target.value = '';
      return;
    }

    if (selectedFile.size === 0) {
      setError('The selected file is empty.');
      event.target.value = '';
      return;
    }

    if (selectedFile.size > MAX_DOCUMENT_SIZE) {
      setError('Document must not exceed 5 MB.');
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

      const response = await uploadMyDocumentApi(file, documentType);

      if (response?.success !== true) {
        throw new Error(response?.message || 'Document upload failed.');
      }

      if (!isMountedRef.current) return;

      setMessage(response.message || 'Document uploaded successfully.');
      setFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      await loadDocuments();
    } catch (err) {
      if (isMountedRef.current) {
        setError(err?.message || 'Unable to upload document.');
      }
    } finally {
      uploadInProgressRef.current = false;
      if (isMountedRef.current) {
        setUploading(false);
      }
    }
  };

  const handleViewDoc = async (doc) => {
    setError('');
    setBusyDocId(doc.id);
    try {
      await viewStudentDocumentApi(doc.id);
    } catch (err) {
      if (isMountedRef.current) {
        setError(err?.message || 'Unable to open document.');
      }
    } finally {
      if (isMountedRef.current) setBusyDocId(null);
    }
  };

  const handleDownloadDoc = async (doc) => {
    setError('');
    setBusyDocId(doc.id);
    try {
      await downloadStudentDocumentApi(doc.id, doc.fileName);
    } catch (err) {
      if (isMountedRef.current) {
        setError(err?.message || 'Unable to download document.');
      }
    } finally {
      if (isMountedRef.current) setBusyDocId(null);
    }
  };

  const handleDeleteDoc = async (docId) => {
    setError('');
    setMessage('');
    setBusyDocId(docId);
    try {
      const response = await deleteMyDocumentApi(docId);
      if (response?.success === false) {
        throw new Error(response?.message || 'Unable to delete document.');
      }
      if (!isMountedRef.current) return;
      setConfirmDeleteId(null);
      setMessage('Document deleted successfully.');
      await loadDocuments();
    } catch (err) {
      if (isMountedRef.current) {
        setError(err?.message || 'Unable to delete document.');
      }
    } finally {
      if (isMountedRef.current) setBusyDocId(null);
    }
  };

  return (
    <section className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-gray-500" />
            <h2 className="font-bold text-gray-900">My Documents</h2>
            {documents.length > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold tabular-nums">
                {documents.length}
              </span>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-1">
            Upload and manage your resume, transcripts, and certificates for campus placement drives.
          </p>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700">
          <span>Document Type</span>
          <select
            aria-label="Document Type"
            value={documentType}
            onChange={handleTypeChange}
            disabled={uploading}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-900 focus:outline-none focus:border-gray-900"
          >
            {DOCUMENT_TYPES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center">
        <div className="w-12 h-12 rounded-full bg-gray-50 flex items-center justify-center mx-auto mb-3">
          <UploadCloud className="w-6 h-6 text-gray-500" />
        </div>

        <p className="text-sm font-semibold text-gray-800">
          Select your {DOCUMENT_TYPES.find((d) => d.value === documentType)?.label || 'document'}
        </p>

        <p className="text-xs text-gray-400 mt-1">
          {documentType === 'RESUME'
            ? 'PDF format only · Maximum file size 5 MB'
            : 'PDF, JPG, JPEG, or PNG · Maximum file size 5 MB'}
        </p>

        <input
          ref={fileInputRef}
          id="student-document-input"
          type="file"
          accept={
            documentType === 'RESUME'
              ? '.pdf,application/pdf'
              : '.pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png'
          }
          onChange={handleFileChange}
          disabled={uploading}
          aria-label="Choose document file"
          className="sr-only peer"
        />

        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <label
            htmlFor="student-document-input"
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#FECC00] text-[#111827] text-sm font-semibold cursor-pointer hover:bg-yellow-400 peer-focus-visible:ring-2 peer-focus-visible:ring-gray-900 peer-focus-visible:ring-offset-2"
          >
            Choose File
          </label>

          <button
            type="button"
            onClick={handleUpload}
            disabled={!file || uploading}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-gray-900 text-white text-sm font-semibold hover:bg-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:ring-offset-2 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {uploading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                Uploading...
              </>
            ) : (
              'Upload Document'
            )}
          </button>
        </div>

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
        <p role="alert" className="text-sm text-rose-600 flex items-center gap-2 bg-rose-50 border border-rose-200 rounded-lg px-3.5 py-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {message && (
        <p role="status" aria-live="polite" className="text-sm text-emerald-700 flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3.5 py-2.5">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </p>
      )}

      <div>
        <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-3">
          Uploaded Documents
        </h3>

        {loadingDocs ? (
          <div className="flex items-center gap-2 text-xs text-gray-500 p-4 rounded-lg bg-gray-50 border border-gray-200">
            <RefreshCw className="w-4 h-4 animate-spin text-gray-400" />
            <span>Loading uploaded documents...</span>
          </div>
        ) : documents.length > 0 ? (
          <div className="space-y-2.5">
            {documents.map((doc) => {
              const isBusy = busyDocId === doc.id;
              return (
                <div
                  key={doc.id}
                  className="p-3.5 rounded-lg border border-gray-200 bg-gray-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-white border border-gray-200 flex items-center justify-center text-gray-600 shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-gray-900 truncate" title={doc.fileName}>
                        {doc.fileName}
                      </p>
                      <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                        <span className="px-2 py-0.5 rounded bg-white border border-gray-200 font-semibold text-[11px] text-gray-700">
                          {doc.documentType}
                        </span>
                        {doc.uploadedAt && (
                          <span className="tabular-nums">{formatDate(doc.uploadedAt)}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleViewDoc(doc)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-xs font-semibold text-gray-700 disabled:opacity-50"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>View</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDownloadDoc(doc)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-900 hover:bg-gray-800 text-xs font-semibold text-white disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                    {confirmDeleteId === doc.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDeleteDoc(doc.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white disabled:opacity-50"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-xs font-semibold text-gray-700"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(doc.id)}
                        aria-label={`Delete ${doc.fileName}`}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-xs font-semibold text-rose-700 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50/50 p-4 text-center text-xs text-gray-500">
            No documents uploaded yet.
          </div>
        )}
      </div>
    </section>
  );
}

function ChangePasswordModal({ isOpen, onClose }) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleEscape = (event) => {
      if (event.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isOpen, submitting, onClose]);

  useEffect(() => {
    if (isOpen) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setError('');
      setSuccess('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    if (!currentPassword || !newPassword || !confirmPassword) {
      setError('All password fields are required.');
      return;
    }

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }

    if (newPassword === currentPassword) {
      setError('New password must differ from your current password.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await changeMyPasswordApi({ currentPassword, newPassword });
      setSuccess(response?.message || 'Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err?.message || 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-password-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-xl border border-gray-200 bg-white shadow-xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-gray-700" />
            <h2 id="change-password-title" className="text-base font-bold text-gray-900">
              Change Password
            </h2>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close change password dialog"
            className="rounded p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-5 space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          {success && (
            <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {success}
            </div>
          )}

          <label className="block text-xs font-semibold text-gray-700">
            <span>Current Password</span>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none"
            />
          </label>

          <label className="block text-xs font-semibold text-gray-700">
            <span>New Password</span>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none"
            />
          </label>

          <label className="block text-xs font-semibold text-gray-700">
            <span>Confirm New Password</span>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              className="mt-1.5 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none"
            />
          </label>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-lg border border-gray-300 px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#FECC00] px-4 py-2 text-xs font-bold text-[#111827] hover:bg-yellow-400 disabled:opacity-50"
            >
              {submitting ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
    </div>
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
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);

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
  const placementStatus = profile?.placementStatus || 'NOT_SELECTED';
  const isOfferAccepted = placementStatus === 'OFFER_ACCEPTED';
  const isSelected = placementStatus === 'SELECTED';
  const isOfferDeclined = placementStatus === 'OFFER_DECLINED';
  const isPlaced = isOfferAccepted || isSelected;
  const isAccountActive = (profile?.isActive ?? user?.isActive) !== false;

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
              {isAccountActive ? (
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-400" />
              )}
              {isAccountActive ? 'Active Student' : 'Inactive Account'}
            </span>

            <span className="inline-flex items-center gap-2 bg-white/10 border border-white/10 rounded-full px-3 py-1.5 text-xs font-medium">
              <GraduationCap className="w-4 h-4 text-gray-300" />
              Batch {profile?.graduationYear || '—'}
            </span>

            <button
              type="button"
              onClick={() => setIsPasswordModalOpen(true)}
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 border border-white/15 rounded-full px-3 py-1.5 text-xs font-semibold text-white transition"
            >
              <KeyRound className="w-3.5 h-3.5 text-[#FECC00]" />
              Change Password
            </button>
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

            <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${isAccountActive ? 'text-emerald-700 bg-emerald-50' : 'text-amber-700 bg-amber-50'}`}>
              {isAccountActive ? (
                <ShieldCheck className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              {isAccountActive ? 'Active Student' : 'Inactive Account'}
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
                {isOfferAccepted ? 'Offer Accepted' : 'Selected'}
              </p>

              {(profile?.companyName || profile?.packageLPA != null) && (
                <div className="mt-3 p-3 rounded-lg bg-emerald-50/70 border border-emerald-100 space-y-1">
                  {profile?.companyName && (
                    <p className="text-sm font-bold text-gray-900">
                      {profile.companyName}
                    </p>
                  )}
                  {profile?.packageLPA !== null && profile?.packageLPA !== undefined && (
                    <p className="text-xs font-semibold text-emerald-800 tabular-nums">
                      CTC: {formatCTC(profile.packageLPA)}
                    </p>
                  )}
                </div>
              )}

              <p className="text-sm text-gray-600 mt-3 leading-relaxed">
                {isOfferAccepted
                  ? 'Your official offer acceptance is recorded. Congratulations!'
                  : 'Your placement record confirms a selection. Congratulations!'}
              </p>

              <div className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-100">
                <div className="flex items-start gap-2">
                  <LockKeyhole className="w-4 h-4 text-amber-700 mt-0.5 shrink-0" />

                  <p className="text-xs text-amber-900 leading-relaxed">
                    <strong>Clause 4.2:</strong> Your placement profile is
                    locked according to the institute placement policy.
                  </p>
                </div>
              </div>
            </div>
          ) : isOfferDeclined ? (
            <div>
              <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center mb-4">
                <AlertCircle className="w-6 h-6 text-amber-600" />
              </div>

              <p className="text-lg font-bold text-amber-800">
                Offer Declined
              </p>

              {profile?.companyName && (
                <p className="text-xs font-semibold text-gray-700 mt-1">
                  Previous selection: {profile.companyName}
                  {profile?.packageLPA != null ? ` (${formatCTC(profile.packageLPA)})` : ''}
                </p>
              )}

              <p className="text-sm text-gray-600 mt-2 leading-relaxed">
                Your recorded offer was declined. Contact the Training &amp; Placement Cell regarding drive eligibility rules.
              </p>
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

          {profile?.academicPathway === 'DIPLOMA' ? (
            <AcademicCard
              icon={BookOpen}
              label="Diploma Percentage"
              value={formatValue(profile?.diplomaPercentage, '%')}
              description="Lateral entry diploma"
            />
          ) : (
            <AcademicCard
              icon={BookOpen}
              label="12th Percentage"
              value={formatValue(profile?.twelfthPercentage, '%')}
              description="Higher secondary"
            />
          )}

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

      {/* Student Documents */}
      <StudentDocumentsCard />

      <ChangePasswordModal
        isOpen={isPasswordModalOpen}
        onClose={() => setIsPasswordModalOpen(false)}
      />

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
