
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    X,
    Globe,
    BriefcaseBusiness,
    CalendarDays,
    Users,
    Plus,
    Pencil,
    Trash2,
    RefreshCw,
    AlertCircle,
    CheckCircle2,
    ExternalLink,
} from "lucide-react";

import {
    getCompanyByIdApi,
    getCompanyPlacementsApi,
    createCompanyJobRoleApi,
    updateJobRoleApi,
    deleteJobRoleApi,
    updateCompanyApi,
} from "../../../api/companies";

import { useDialogModal } from "../../../hooks/useDialogModal";
import { DriveStatusBadge } from "../../../components/console/ConsoleUI";

const TABS = [
    { id: "roles", label: "Job Roles", icon: BriefcaseBusiness },
    { id: "drives", label: "Campus Drives", icon: CalendarDays },
    { id: "students", label: "Hired Students", icon: Users },
];

const PAGE_SIZE = 10;

function getInitials(name = "") {
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "")
        .join("");
}

function formatPackage(value) {
    if (value === null || value === undefined || value === "") return "—";

    const amount = Number(value);

    return Number.isFinite(amount)
        ? `₹${amount.toFixed(2)} LPA`
        : "—";
}

function formatDate(value) {
    if (!value) return "—";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) return "—";

    return date.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
}

function StatusBadge({ status }) {
    const normalized = String(status || "UNKNOWN").toUpperCase();
    if (["UPCOMING", "ONGOING", "COMPLETED", "CANCELLED"].includes(normalized)) return <DriveStatusBadge status={normalized} />;

    const styles = {
        ACTIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
        INACTIVE: "bg-gray-100 text-gray-600 border-gray-200",
        SELECTED: "bg-blue-50 text-blue-700 border-blue-200",
        OFFER_ACCEPTED: "bg-emerald-50 text-emerald-700 border-emerald-200",
        OFFER_DECLINED: "bg-rose-50 text-rose-700 border-rose-200",
        COMPLETED: "bg-emerald-50 text-emerald-700 border-emerald-200",
        CANCELLED: "bg-rose-50 text-rose-700 border-rose-200",
        UPCOMING: "bg-blue-50 text-blue-700 border-blue-200",
        ONGOING: "bg-amber-50 text-amber-700 border-amber-200",
        SCHEDULED: "bg-blue-50 text-blue-700 border-blue-200",
        IN_PROGRESS: "bg-amber-50 text-amber-700 border-amber-200",
    };

    return (
        <span
            className={`inline-flex items-center px-2 py-1 rounded border text-[10px] font-bold ${styles[normalized] ||
                "bg-slate-50 text-slate-600 border-slate-200"
                }`}
        >
            {normalized.replaceAll("_", " ")}
        </span>
    );
}

function EmptyState({ message }) {
    return (
        <div className="py-12 text-center">
            <p className="text-sm font-medium text-gray-700">{message}</p>
        </div>
    );
}

function LoadingState() {
    return (
        <div className="space-y-3 p-5">
            {[1, 2, 3].map((item) => (
                <div
                    key={item}
                    className="h-20 rounded-md bg-gray-100 animate-pulse"
                />
            ))}
        </div>
    );
}

function RoleForm({ initialData, onSave, onCancel, saving }) {
    const [form, setForm] = useState({
        title: initialData?.title || "",
        domain: initialData?.domain || "",
        description: initialData?.description || "",
    });

    const [error, setError] = useState("");

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!form.title.trim()) {
            setError("Job role title is required.");
            return;
        }

        setError("");

        try {
            await onSave({
                title: form.title.trim(),
                domain: form.domain.trim() || null,
                description: form.description.trim() || null,
            });
        } catch (err) {
            setError(err.message || "Unable to save job role.");
        }
    };

    return (
        <form
            onSubmit={handleSubmit}
            noValidate
            className="p-4 border border-[#E5E7EB] rounded-md bg-slate-50 space-y-3"
        >
            <h4 className="text-sm font-bold text-gray-900">
                {initialData ? "Edit Job Role" : "Add Job Role"}
            </h4>

            {error && (
                <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded p-2">
                    {error}
                </p>
            )}

            <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Role Title *
                </label>

                <input
                    value={form.title}
                    onChange={(event) =>
                        setForm((prev) => ({ ...prev, title: event.target.value }))
                    }
                    required
                    maxLength={150}
                    placeholder="e.g. Software Engineer"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-amber-300"
                />
            </div>

            <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Domain
                </label>

                <input
                    value={form.domain}
                    onChange={(event) =>
                        setForm((prev) => ({ ...prev, domain: event.target.value }))
                    }
                    placeholder="e.g. Backend Development"
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-amber-300"
                />
            </div>

            <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Description
                </label>

                <textarea
                    rows={2}
                    value={form.description}
                    onChange={(event) =>
                        setForm((prev) => ({ ...prev, description: event.target.value }))
                    }
                    placeholder="Describe the responsibilities..."
                    className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm outline-none resize-y focus:ring-2 focus:ring-amber-300"
                />
            </div>

            <div className="flex justify-end gap-2">
                <button
                    type="button"
                    onClick={onCancel}
                    disabled={saving}
                    className="px-3 py-2 rounded-md border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-white"
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    disabled={saving}
                    className="px-3 py-2 rounded-md bg-[#FECC00] text-xs font-bold text-gray-900 hover:bg-[#EABD00] disabled:opacity-60"
                >
                    {saving ? "Saving..." : "Save Role"}
                </button>
            </div>
        </form>
    );
}

function RolesTab({ companyId, roles, drives = [], onRolesChange }) {
    const [showForm, setShowForm] = useState(false);
    const [editingRole, setEditingRole] = useState(null);
    const [confirmDeleteRoleId, setConfirmDeleteRoleId] = useState(null);
    const [deletingRoleId, setDeletingRoleId] = useState(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [feedback, setFeedback] = useState("");

    const driveCountByRoleId = drives.reduce((acc, drive) => {
        const roleId = drive?.jobRoleId ?? drive?.jobRole?.id;
        if (roleId) {
            acc[roleId] = (acc[roleId] || 0) + 1;
        }
        return acc;
    }, {});

    const handleSave = async (payload) => {
        setSaving(true);
        setError("");
        setFeedback("");

        try {
            if (editingRole) {
                await updateJobRoleApi(editingRole.id, payload);

                onRolesChange(
                    roles.map((role) =>
                        role.id === editingRole.id ? { ...role, ...payload } : role
                    )
                );

                setFeedback("Job role updated successfully.");
            } else {
                const response = await createCompanyJobRoleApi(companyId, payload);
                const newRole = response?.data;

                if (newRole) {
                    onRolesChange([...roles, newRole]);
                }

                setFeedback("Job role created successfully.");
            }

            setShowForm(false);
            setEditingRole(null);
        } catch (err) {
            setError(err.message || "Unable to save job role.");
            throw err;
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (role) => {
        setDeletingRoleId(role.id);
        setError("");
        setFeedback("");

        try {
            await deleteJobRoleApi(role.id);

            onRolesChange(roles.filter((item) => item.id !== role.id));
            setConfirmDeleteRoleId(null);
            setFeedback("Job role deleted successfully.");
        } catch (err) {
            if (err.status === 409) {
                setError(
                    "This role is linked to a placement drive and cannot be deleted. Preserve the role and its history."
                );
            } else {
                setError(err.message || "Unable to delete job role.");
            }
            setConfirmDeleteRoleId(null);
        } finally {
            setDeletingRoleId(null);
        }
    };

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h3 className="text-sm font-bold text-gray-900">Job Roles</h3>
                    <p className="text-xs text-gray-500 mt-1">
                        {roles.length} registered roles
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => {
                        setEditingRole(null);
                        setShowForm((previous) => !previous);
                        setError("");
                    }}
                    className="px-3 py-2 bg-[#FECC00] hover:bg-[#EABD00] rounded-md text-xs font-bold text-gray-900 flex items-center gap-1.5"
                >
                    <Plus className="w-3.5 h-3.5" />
                    Add Role
                </button>
            </div>

            {error && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-md text-xs text-rose-800 flex gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {error}
                </div>
            )}

            {feedback && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-800 flex gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {feedback}
                </div>
            )}

            {showForm && (
                <RoleForm
                    initialData={editingRole}
                    onSave={handleSave}
                    onCancel={() => {
                        setShowForm(false);
                        setEditingRole(null);
                    }}
                    saving={saving}
                />
            )}

            {roles.length === 0 ? (
                <EmptyState message="No job roles have been added for this company." />
            ) : (
                <div className="space-y-3">
                    {roles.map((role) => (
                        <div
                            key={role.id}
                            className="border border-[#E5E7EB] rounded-md p-4"
                        >
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                    <h4 className="text-sm font-semibold text-gray-900">
                                        {role.title}
                                    </h4>

                                    {role.domain && (
                                        <span className="inline-flex mt-2 px-2 py-1 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                                            {role.domain}
                                        </span>
                                    )}

                                    {role.description && (
                                        <p className="mt-2 text-xs text-gray-600 leading-5">
                                            {role.description}
                                        </p>
                                    )}

                                    <p className="mt-2 text-[11px] text-gray-500">
                                        {role._count?.placementDrives ??
                                            role.placementDriveCount ??
                                            driveCountByRoleId[role.id] ??
                                            0}{" "}
                                        associated drives
                                    </p>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setEditingRole(role);
                                            setShowForm(true);
                                            setConfirmDeleteRoleId(null);
                                            setError("");
                                        }}
                                        className="p-2 rounded-md text-gray-500 hover:bg-gray-100"
                                        aria-label={`Edit ${role.title}`}
                                    >
                                        <Pencil className="w-4 h-4" />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => {
                                            setConfirmDeleteRoleId(role.id);
                                            setError("");
                                        }}
                                        className="p-2 rounded-md text-rose-600 hover:bg-rose-50"
                                        aria-label={`Delete ${role.title}`}
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            </div>

                            {confirmDeleteRoleId === role.id && (
                                <div className="mt-3 pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2">
                                    <p className="text-xs text-rose-700 font-medium">
                                        Delete &ldquo;{role.title}&rdquo;? This action cannot be undone.
                                    </p>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => setConfirmDeleteRoleId(null)}
                                            disabled={deletingRoleId === role.id}
                                            className="px-2.5 py-1.5 rounded border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => handleDelete(role)}
                                            disabled={deletingRoleId === role.id}
                                            className="px-2.5 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-xs font-semibold text-white disabled:opacity-50"
                                        >
                                            {deletingRoleId === role.id ? "Deleting..." : "Confirm Delete"}
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function DrivesTab({ company }) {
    const drives = company?.placementDrives || [];

    if (drives.length === 0) {
        return <EmptyState message="No campus drives found for this company." />;
    }

    return (
        <div className="space-y-3">
            <div>
                <h3 className="text-sm font-bold text-gray-900">Campus Drives</h3>
                <p className="text-xs text-gray-500 mt-1">
                    {drives.length} drives associated with this company
                </p>
            </div>

            {drives.map((drive) => (
                <div
                    key={drive.id}
                    className="border border-[#E5E7EB] rounded-md p-4"
                >
                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                            <h4 className="text-sm font-semibold text-gray-900">
                                {drive.title || "Untitled Drive"}
                            </h4>

                            <p className="mt-1 text-xs text-gray-600">
                                {drive.jobRole?.title || "Job role not specified"}
                            </p>
                        </div>

                        <StatusBadge status={drive.status} />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                        <div>
                            <p className="text-[11px] text-gray-500">Package</p>
                            <p className="mt-1 text-sm font-bold text-gray-900">
                                {formatPackage(drive.packageLPA)}
                            </p>
                        </div>

                        <div>
                            <p className="text-[11px] text-gray-500">Drive Date</p>
                            <p className="mt-1 text-sm font-semibold text-gray-800">
                                {formatDate(drive.driveDate)}
                            </p>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );
}

function StudentsTab({ companyId }) {
    const [students, setStudents] = useState([]);
    const [pagination, setPagination] = useState({
        page: 1,
        totalPages: 1,
        total: 0,
    });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchStudents = useCallback(async (page) => {
        setLoading(true);
        setError("");

        try {
            const response = await getCompanyPlacementsApi(companyId, {
                page,
                limit: PAGE_SIZE,
            });

            const records = Array.isArray(response?.data) ? response.data : [];
            const total = response?.pagination?.total ?? records.length;
            const totalPages = Math.max(
                1,
                response?.pagination?.totalPages ??
                Math.ceil(total / PAGE_SIZE)
            );

            if (page > totalPages && page > 1) {
                setPagination((previous) => ({
                    ...previous,
                    page: totalPages,
                }));
                return;
            }

            setStudents(records);
            setPagination({
                page,
                totalPages,
                total,
            });
        } catch (err) {
            setStudents([]);
            setError(err.message || "Unable to load placement records.");
        } finally {
            setLoading(false);
        }
    }, [companyId]);

    useEffect(() => {
        fetchStudents(pagination.page);
    }, [fetchStudents, pagination.page]);

    if (loading) return <LoadingState />;

    if (error) {
        return (
            <div className="p-4 bg-rose-50 border border-rose-200 rounded-md">
                <p className="text-xs text-rose-800">{error}</p>
                <button
                    type="button"
                    onClick={() => fetchStudents(pagination.page)}
                    className="mt-3 text-xs font-bold text-rose-700 underline"
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div className="space-y-4">
            <div>
                <h3 className="text-sm font-bold text-gray-900">Hired Students</h3>
                <p className="text-xs text-gray-500 mt-1">
                    {pagination.total} placement records
                </p>
                <p className="text-[11px] text-gray-400 mt-1">
                    Records reflect non-voided selections returned by the backend.
                </p>
            </div>

            {students.length === 0 ? (
                <EmptyState message="No placement records found for this company." />
            ) : (
                <>
                    <div className="overflow-x-auto border border-[#E5E7EB] rounded-md">
                        <table className="w-full min-w-[760px] text-left">
                            <thead className="bg-slate-50 border-b border-[#E5E7EB]">
                                <tr>
                                    {[
                                        "Student",
                                        "PRN",
                                        "Department",
                                        "Job Role",
                                        "Package",
                                        "Status",
                                        "Selected At",
                                    ].map((heading) => (
                                        <th
                                            key={heading}
                                            className="px-3 py-3 text-[10px] uppercase tracking-wide font-bold text-gray-500"
                                        >
                                            {heading}
                                        </th>
                                    ))}
                                </tr>
                            </thead>

                            <tbody className="divide-y divide-[#E5E7EB]">
                                {students.map((record) => (
                                    <tr key={record.id}>
                                        <td className="px-3 py-3 text-xs font-semibold text-gray-900">
                                            {record.student?.user?.name || "—"}
                                        </td>

                                        <td className="px-3 py-3 text-xs text-gray-600">
                                            {record.student?.PRN || "—"}
                                        </td>

                                        <td className="px-3 py-3 text-xs text-gray-600">
                                            {record.student?.department?.code || "—"}
                                        </td>

                                        <td className="px-3 py-3 text-xs text-gray-600">
                                            {record.drive?.jobRole?.title || "—"}
                                        </td>

                                        <td className="px-3 py-3 text-xs font-semibold text-gray-900">
                                            {formatPackage(record.packageLPA)}
                                        </td>

                                        <td className="px-3 py-3">
                                            <StatusBadge status={record.status} />
                                        </td>

                                        <td className="px-3 py-3 text-xs text-gray-600">
                                            {formatDate(record.selectedAt)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <div className="flex items-center justify-between gap-3">
                        <p className="text-xs text-gray-500">
                            Page {pagination.page} of {pagination.totalPages}
                        </p>

                        <div className="flex gap-2">
                            <button
                                type="button"
                                disabled={pagination.page <= 1}
                                onClick={() =>
                                    setPagination((previous) => ({
                                        ...previous,
                                        page: previous.page - 1,
                                    }))
                                }
                                className="px-3 py-2 border border-gray-300 rounded-md text-xs font-semibold disabled:opacity-40"
                            >
                                Previous
                            </button>

                            <button
                                type="button"
                                disabled={pagination.page >= pagination.totalPages}
                                onClick={() =>
                                    setPagination((previous) => ({
                                        ...previous,
                                        page: previous.page + 1,
                                    }))
                                }
                                className="px-3 py-2 border border-gray-300 rounded-md text-xs font-semibold disabled:opacity-40"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

export default function CompanyDetailDrawer({
    company,
    isOpen,
    onClose,
    onEdit,
    onCompanyUpdated,
    refreshKey = 0,
    disableEscape = false,
}) {
    const dialogRef = useRef(null);
    useDialogModal(dialogRef, isOpen);
    const [details, setDetails] = useState(null);
    const [activeTab, setActiveTab] = useState("roles");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [updatingStatus, setUpdatingStatus] = useState(false);

    const companyId = company?.id;
    const prevRefreshKeyRef = useRef(refreshKey);

    const fetchDetails = useCallback(async () => {
        if (!companyId) return;

        setLoading(true);
        setError("");

        try {
            const response = await getCompanyByIdApi(companyId);

            if (!response?.data) {
                throw new Error("Company details were not returned by the server.");
            }

            setDetails(response.data);
        } catch (err) {
            setDetails(null);
            setError(err.message || "Unable to load company details.");
        } finally {
            setLoading(false);
        }
    }, [companyId]);

    useEffect(() => {
        if (isOpen && companyId) {
            setActiveTab("roles");
            setDetails(null);
            fetchDetails();
        }
    }, [isOpen, companyId, fetchDetails]);

    useEffect(() => {
        if (refreshKey === prevRefreshKeyRef.current) return;
        prevRefreshKeyRef.current = refreshKey;

        if (isOpen && companyId) {
            fetchDetails();
        }
    }, [isOpen, companyId, refreshKey, fetchDetails]);

    const handleStatusToggle = async () => {
        if (!details || updatingStatus) return;

        setUpdatingStatus(true);
        setError("");

        try {
            const updatedStatus = !details.isActive;

            const response = await updateCompanyApi(details.id, {
                isActive: updatedStatus,
            });

            setDetails((previous) => ({
                ...previous,
                ...(response?.data || {}),
                isActive: updatedStatus,
            }));

            onCompanyUpdated?.({
                ...details,
                ...(response?.data || {}),
                isActive: updatedStatus,
            });
        } catch (err) {
            setError(err.message || "Unable to update company status.");
        } finally {
            setUpdatingStatus(false);
        }
    };

    const handleRolesChange = (roles) => {
        setDetails((previous) => ({
            ...previous,
            jobRoles: roles,
        }));
    };

    if (!isOpen) return null;

    return (
        <dialog ref={dialogRef} aria-labelledby="company-details-title" onCancel={event => { event.preventDefault(); if (!disableEscape && !updatingStatus) onClose(); }} className="console-dialog console-drawer console-form fixed inset-y-0 left-auto right-0 m-0 p-0 h-dvh max-h-none w-full max-w-2xl border border-gray-200 bg-white">
            <div className="flex flex-col h-full min-h-0">
                <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                    <div>
                        <p className="text-[11px] uppercase tracking-wide font-bold text-gray-400">
                            Company Directory
                        </p>
                        <h2 id="company-details-title" tabIndex={-1} className="text-base font-bold text-gray-900 mt-1">
                            Company Details
                        </h2>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        className="p-2 rounded-md text-gray-500 hover:bg-gray-100"
                        aria-label="Close drawer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {loading ? (
                    <LoadingState />
                ) : error && !details ? (
                    <div className="p-5">
                        <div className="p-4 rounded-md bg-rose-50 border border-rose-200">
                            <div className="flex items-center gap-2 text-rose-800">
                                <AlertCircle className="w-4 h-4" />
                                <p className="text-sm font-semibold">Unable to load company</p>
                            </div>
                            <p className="text-xs text-rose-700 mt-2">{error}</p>
                            <button
                                type="button"
                                onClick={fetchDetails}
                                className="mt-3 text-xs font-bold underline text-rose-800"
                            >
                                Retry
                            </button>
                        </div>
                    </div>
                ) : details ? (
                    <>
                        <div className="px-5 py-5 border-b border-[#E5E7EB]">
                            <div className="flex items-start gap-3">
                                <div className="w-12 h-12 shrink-0 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-sm font-bold text-slate-700">
                                    {getInitials(details.name)}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <h3 className="text-lg font-bold text-gray-900 break-words">
                                        {details.name}
                                    </h3>

                                    <div className="mt-2 flex flex-wrap items-center gap-3">
                                        <StatusBadge
                                            status={details.isActive ? "ACTIVE" : "INACTIVE"}
                                        />

                                        {details.website && (
                                            <a
                                                href={details.website}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="flex items-center gap-1 text-xs text-blue-700 hover:underline break-all"
                                            >
                                                <Globe className="w-3.5 h-3.5 shrink-0" />
                                                Website
                                                <ExternalLink className="w-3 h-3" />
                                            </a>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {details.description && (
                                <p className="mt-4 text-xs leading-5 text-gray-600">
                                    {details.description}
                                </p>
                            )}

                            <div className="mt-4 flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={handleStatusToggle}
                                    disabled={updatingStatus}
                                    className="px-3 py-2 rounded-md border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                >
                                    {updatingStatus
                                        ? "Updating..."
                                        : details.isActive
                                            ? "Deactivate Company"
                                            : "Activate Company"}
                                </button>

                                <button
                                    type="button"
                                    onClick={() => onEdit?.(details)}
                                    className="px-3 py-2 rounded-md bg-[#FECC00] hover:bg-[#EABD00] text-xs font-bold text-gray-900"
                                >
                                    Edit Company
                                </button>
                            </div>

                            {error && (
                                <p className="mt-3 text-xs text-rose-700">{error}</p>
                            )}
                        </div>

                        <div className="border-b border-[#E5E7EB] px-4">
                            <div className="flex gap-5 overflow-x-auto">
                                {TABS.map((tab) => {
                                    const Icon = tab.icon;
                                    const selected = activeTab === tab.id;

                                    return (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            onClick={() => setActiveTab(tab.id)}
                                            className={`shrink-0 py-3 flex items-center gap-2 border-b-2 text-xs font-semibold ${selected
                                                    ? "border-[#FECC00] text-gray-900"
                                                    : "border-transparent text-gray-500 hover:text-gray-800"
                                                }`}
                                        >
                                            <Icon className="w-3.5 h-3.5" />
                                            {tab.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="flex-1 overflow-y-auto p-5">
                            {activeTab === "roles" && (
                                <RolesTab
                                    companyId={details.id}
                                    roles={details.jobRoles || []}
                                    drives={details.placementDrives || []}
                                    onRolesChange={handleRolesChange}
                                />
                            )}

                            {activeTab === "drives" && (
                                <DrivesTab company={details} />
                            )}

                            {activeTab === "students" && (
                                <StudentsTab companyId={details.id} />
                            )}
                        </div>
                    </>
                ) : null}
            </div>
        </dialog>
    );
}
