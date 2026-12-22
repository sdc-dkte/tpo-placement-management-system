import { useUnsavedClose } from "../../../hooks/useUnsavedClose";
import { useDialogModal } from "../../../hooks/useDialogModal";
import React, { useState, useEffect, useRef } from "react";
import { X, Plus, Building2, GraduationCap, AlertCircle, Loader2 } from "lucide-react";
import {
  getCompaniesForSelectApi,
  getCompanyJobRolesForSelectApi,
  createCompanyQuickApi,
  createJobRoleQuickApi,
  createDriveApi,
} from "../../../api/drives";
import { getDepartmentsApi } from "../../../api/students";

const DEFAULT_VENUE = "DKTE Main Auditorium & Seminar Complex";
const CURRENT_YEAR = new Date().getFullYear();
const GRADUATION_YEARS = [CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1, CURRENT_YEAR + 2];

export default function CreateDriveModal({ isOpen, onClose, onDriveCreated }) {
  const dialogRef = useRef(null);
  const busyRef = useRef(false);
  const quickAddBusyRef = useRef(false);
  const { markDirty, requestClose: close } = useUnsavedClose(onClose, busyRef);
  const requestClose = () => { if (!quickAddBusyRef.current) close(); };
  useDialogModal(dialogRef, isOpen);
  const companiesRef = useRef([]);
  const titleTouchedRef = useRef(false);

  const [companies, setCompanies] = useState([]);
  const [jobRoles, setJobRoles] = useState([]);
  const [departments, setDepartments] = useState([]);

  const [selectedCompanyId, setSelectedCompanyId] = useState("");
  const [selectedJobRoleId, setSelectedJobRoleId] = useState("");
  const [driveTitle, setDriveTitle] = useState("");
  const [packageLPA, setPackageLPA] = useState("");
  const [driveDate, setDriveDate] = useState("");
  const [applicationDeadline, setApplicationDeadline] = useState("");
  const [hiringProcess, setHiringProcess] = useState("");
  const [venue, setVenue] = useState(DEFAULT_VENUE);

  const [minCGPA, setMinCGPA] = useState("7.50");
  const [maxBacklogs, setMaxBacklogs] = useState("0");
  const [minTenth, setMinTenth] = useState("60.00");
  const [minTwelfthOrDip, setMinTwelfthOrDip] = useState("65.00");
  const [selectedDeptIds, setSelectedDeptIds] = useState([]);
  const [graduationYears, setGraduationYears] = useState([CURRENT_YEAR]);

  const [isAddingCompany, setIsAddingCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [isAddingRole, setIsAddingRole] = useState(false);
  const [newRoleTitle, setNewRoleTitle] = useState("");
  const [isQuickAdding, setIsQuickAdding] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [setupFailed, setSetupFailed] = useState(false);
  const [setupRetry, setSetupRetry] = useState(0);
  const [rolesFailed, setRolesFailed] = useState(false);
  const [rolesRetry, setRolesRetry] = useState(0);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setSetupFailed(false);

    Promise.all([
      getCompaniesForSelectApi(),
      getDepartmentsApi(),
    ]).then(([compRes, deptRes]) => {
      if (!active) return;
      const comps = compRes?.data || [];
      const depts = deptRes?.data || [];
      companiesRef.current = comps;
      setCompanies(comps);
      setDepartments(depts);
      setSelectedDeptIds(depts.map((d) => d.id));
      if (comps.length > 0) setSelectedCompanyId(String(comps[0].id));
      setFormError(null);
    }).catch(err => {
      if (active) {
        setSetupFailed(true);
        setFormError(`Could not load companies/departments: ${err.message}.`);
      }
    });

    return () => {
      active = false;
    };
  }, [isOpen, setupRetry]);

  useEffect(() => {
    if (!selectedCompanyId) {
      setJobRoles([]);
      setSelectedJobRoleId("");
      setRolesFailed(false);
      return;
    }

    let active = true;
    setRolesFailed(false);
    getCompanyJobRolesForSelectApi(selectedCompanyId)
      .then((res) => {
        if (!active) return;
        const roles = res?.data || [];
        setJobRoles(roles);
        if (roles.length > 0) {
          setSelectedJobRoleId(String(roles[0].id));
          if (!titleTouchedRef.current) {
            const comp = companiesRef.current.find((c) => String(c.id) === selectedCompanyId);
            if (comp) setDriveTitle(`${comp.name} — ${roles[0].title}`);
          }
        } else {
          setSelectedJobRoleId("");
          if (!titleTouchedRef.current) setDriveTitle("");
        }
      })
      .catch((err) => {
        if (active) {
          setRolesFailed(true);
          setFormError(err.message || "Failed to load job roles.");
        }
      });

    return () => {
      active = false;
    };
  }, [selectedCompanyId, rolesRetry]);

  const handleQuickAddCompany = async () => {
    if (!newCompanyName.trim() || quickAddBusyRef.current) return;
    quickAddBusyRef.current = true;
    setIsQuickAdding(true);
    setFormError(null);
    try {
      const res = await createCompanyQuickApi({ name: newCompanyName.trim() });
      const created = res?.data;
      if (created) {
        companiesRef.current = [...companiesRef.current, created];
        setCompanies(companiesRef.current);
        setSelectedCompanyId(String(created.id));
        setNewCompanyName("");
        setIsAddingCompany(false);
      }
    } catch (err) {
      setFormError(err.message || "Failed to create company.");
    } finally {
      quickAddBusyRef.current = false;
      setIsQuickAdding(false);
    }
  };

  const handleQuickAddRole = async () => {
    if (!newRoleTitle.trim() || !selectedCompanyId || quickAddBusyRef.current) return;
    quickAddBusyRef.current = true;
    setIsQuickAdding(true);
    setFormError(null);
    try {
      const res = await createJobRoleQuickApi(selectedCompanyId, {
        title: newRoleTitle.trim(),
      });
      const created = res?.data;
      if (created) {
        setJobRoles((prev) => [...prev, created]);
        setSelectedJobRoleId(String(created.id));
        setNewRoleTitle("");
        setIsAddingRole(false);
        if (!titleTouchedRef.current) {
          const comp = companiesRef.current.find((c) => String(c.id) === selectedCompanyId);
          if (comp) setDriveTitle(`${comp.name} — ${created.title}`);
        }
      }
    } catch (err) {
      setFormError(err.message || "Failed to create job role.");
    } finally {
      quickAddBusyRef.current = false;
      setIsQuickAdding(false);
    }
  };

  const toggleDepartment = (deptId) => {
    setSelectedDeptIds((prev) =>
      prev.includes(deptId) ? prev.filter((id) => id !== deptId) : [...prev, deptId]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busyRef.current) return;
    setFormError(null);

    if (isAddingCompany) {
      setFormError(
        newCompanyName.trim()
          ? "Click 'Add' to save the new company before creating the drive."
          : "Enter a company name and click 'Add', or switch to 'Select Existing'."
      );
      return;
    }
    if (isAddingRole) {
      setFormError(
        newRoleTitle.trim()
          ? "Click 'Add' to save the new job role before creating the drive."
          : "Enter a role title and click 'Add', or switch to 'Select Existing'."
      );
      return;
    }
    if (!selectedCompanyId) {
      setFormError("Please select or add a recruiting company.");
      return;
    }
    if (!selectedJobRoleId) {
      setFormError("Please select or add a job role.");
      return;
    }
    if (!driveTitle.trim()) {
      setFormError("Drive title is required.");
      return;
    }
    const parsedCTC = parseFloat(packageLPA);
    if (!Number.isFinite(parsedCTC) || parsedCTC <= 0) {
      setFormError("Please enter a valid Annual CTC (in ₹ LPA).");
      return;
    }
    if (!graduationYears.length) { setFormError("Select at least one graduation year."); return; }
    if (selectedDeptIds.length === 0) {
      setFormError("Please select at least one eligible department.");
      return;
    }

    let driveDateIso = null;
    if (driveDate) {
      const parsedDate = new Date(driveDate);
      if (!Number.isFinite(parsedDate.getTime())) {
        setFormError("Please enter a valid drive date and time.");
        return;
      }
      driveDateIso = parsedDate.toISOString();
    }

    const deadline = applicationDeadline ? new Date(applicationDeadline) : null;
    if (deadline && !Number.isFinite(deadline.getTime())) {
      setFormError("Please enter a valid application deadline.");
      return;
    }
    const deadlineIso = deadline?.toISOString() || null;
    if (deadlineIso && driveDateIso && deadlineIso > driveDateIso) {
      setFormError("Application deadline cannot be after the drive date.");
      return;
    }
    busyRef.current = true;
    setIsSubmitting(true);
    try {
      const twelfthOrDip = minTwelfthOrDip !== "" ? parseFloat(minTwelfthOrDip) : null;
      const result = await createDriveApi({
        companyId: Number(selectedCompanyId),
        jobRoleId: Number(selectedJobRoleId),
        title: driveTitle.trim(),
        packageLPA: parsedCTC,
        driveDate: driveDateIso,
        applicationDeadline: deadlineIso,
        hiringProcess: hiringProcess.trim() || null,
        venue: venue.trim() || null,
        status: "UPCOMING",
        eligibility: {
          minimumCGPA: minCGPA !== "" ? parseFloat(minCGPA) : 0,
          maximumBacklogs: maxBacklogs !== "" ? parseInt(maxBacklogs, 10) : 0,
          minimumTenth: minTenth !== "" ? parseFloat(minTenth) : 0,
          minimumTwelfth: twelfthOrDip,
          minimumDiplomaPercentage: twelfthOrDip,
          allowPreviousPlacement: false,
          departmentIds: selectedDeptIds,
          graduationYears,
        },
      });
      onClose();
      onDriveCreated?.(result.data);
    } catch (err) {
      setFormError(err.message || "Failed to create placement drive.");
    } finally {
      busyRef.current = false;
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const criteriaFields = [
    { key: "min-cgpa", label: "Min. CGPA *", value: minCGPA, onChange: setMinCGPA, step: "0.01", max: "10", required: true },
    { key: "max-backlogs", label: "Max Active Backlogs", value: maxBacklogs, onChange: setMaxBacklogs, step: "1", max: "10", required: true },
    { key: "min-tenth", label: "Min. 10th (SSC) %", value: minTenth, onChange: setMinTenth, step: "0.01", max: "100" },
    { key: "min-twelfth-or-diploma", label: "Min. 12th / Diploma %", value: minTwelfthOrDip, onChange: setMinTwelfthOrDip, step: "0.01", max: "100" },
  ];

  return (
    <dialog
      ref={dialogRef}
      onChangeCapture={markDirty}
      aria-labelledby="create-drive-title"
      onCancel={(e) => {
        e.preventDefault();
        requestClose();
      }}
      className="console-dialog console-form p-0 rounded border border-[#CBD5E1] shadow-2xl w-[860px] max-w-[95vw] bg-white text-[#111827] m-auto"
    >
      <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between bg-white rounded-t">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-[#111827] text-[#FECC00] flex items-center justify-center shadow-xs">
            <Plus className="w-4 h-4" />
          </div>
          <div>
            <h2 id="create-drive-title" tabIndex={-1} className="font-bold text-sm text-[#111827]">
              Create placement drive
            </h2>
            <p className="text-[11px] text-gray-500 mt-0.5">
              Job requisition, monetary CTC, and academic eligibility cutoffs
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={isSubmitting}
          onClick={requestClose}
          aria-label="Close dialog"
          className="w-7 h-7 flex items-center justify-center text-gray-500 hover:text-[#111827] rounded hover:bg-slate-100 cursor-pointer"
          title="Close dialog"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {formError && (
        <div role="alert" className="mx-6 mt-4 p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{formError}</span>
          {(setupFailed || rolesFailed) && (
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                if (setupFailed) setSetupRetry((n) => n + 1);
                if (rolesFailed) setRolesRetry((n) => n + 1);
              }}
              className="ml-auto underline font-semibold shrink-0 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="p-6 max-h-[75vh] overflow-y-auto text-xs bg-slate-50/40">
        <fieldset disabled={isSubmitting} className="space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white border border-[#E5E7EB] rounded p-4 space-y-3.5 shadow-xs">
            <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2 font-bold text-[#111827] uppercase tracking-wider text-[11px]">
              <Building2 className="w-3.5 h-3.5 text-gray-600" />
              <span>1. Job Requisition &amp; CTC</span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-gray-700 font-semibold" htmlFor="create-company">Company *</label>
                <button
                  type="button"
                  onClick={() => setIsAddingCompany((v) => !v)}
                  className="text-[11px] text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
                >
                  {isAddingCompany ? "Select Existing" : "+ New Company"}
                </button>
              </div>
              {isAddingCompany ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. NVIDIA Graphics India"
                    id="create-company" value={newCompanyName}
                    onChange={(e) => setNewCompanyName(e.target.value)}
                    className="flex-1 text-xs px-3 py-1.5 border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={isQuickAdding}
                    onClick={handleQuickAddCompany}
                    className="px-3 py-1.5 bg-[#111827] text-white rounded text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select
                  id="create-company" value={selectedCompanyId}
                  onChange={(e) => setSelectedCompanyId(e.target.value)}
                  required
                  className="w-full text-xs px-3 py-2 bg-white border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none"
                >
                  <option value="">Select recruiting company...</option>
                  {companies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-gray-700 font-semibold" htmlFor="create-role">Job Role *</label>
                {selectedCompanyId && !isAddingCompany && (
                  <button
                    type="button"
                    onClick={() => setIsAddingRole((v) => !v)}
                    className="text-[11px] text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
                  >
                    {isAddingRole ? "Select Existing" : "+ New Role"}
                  </button>
                )}
              </div>
              {isAddingRole ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. Software Engineer"
                    id="create-role" value={newRoleTitle}
                    onChange={(e) => setNewRoleTitle(e.target.value)}
                    className="flex-1 text-xs px-3 py-1.5 border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={isQuickAdding}
                    onClick={handleQuickAddRole}
                    className="px-3 py-1.5 bg-[#111827] text-white rounded text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    Add
                  </button>
                </div>
              ) : (
                <select
                  id="create-role" value={selectedJobRoleId}
                  onChange={(e) => {
                    setSelectedJobRoleId(e.target.value);
                    if (!titleTouchedRef.current) {
                      const role = jobRoles.find((r) => String(r.id) === e.target.value);
                      const comp = companies.find((c) => String(c.id) === selectedCompanyId);
                      if (role && comp) setDriveTitle(`${comp.name} — ${role.title}`);
                    }
                  }}
                  required
                  disabled={!selectedCompanyId || jobRoles.length === 0}
                  className="w-full text-xs px-3 py-2 bg-white border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none disabled:bg-slate-100"
                >
                  {jobRoles.length === 0 ? (
                    <option value="">
                      {selectedCompanyId ? "No roles found. Click '+ New Role'" : "Select company first"}
                    </option>
                  ) : (
                    jobRoles.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}
                      </option>
                    ))
                  )}
                </select>
              )}
            </div>

            <div>
              <label className="block text-gray-700 font-semibold mb-1" htmlFor="create-driveTitle">Drive Title *</label>
              <input
                type="text"
                id="create-driveTitle" value={driveTitle}
                onChange={(e) => {
                  titleTouchedRef.current = true;
                  setDriveTitle(e.target.value);
                }}
                required
                placeholder="e.g. NVIDIA — Software Engineer"
                className="w-full text-xs px-3 py-2 border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-gray-700 font-semibold mb-1" htmlFor="create-packageLPA">Annual CTC (₹ LPA) *</label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-gray-500 font-mono font-bold">₹</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  id="create-packageLPA" value={packageLPA}
                  onChange={(e) => setPackageLPA(e.target.value)}
                  required
                  placeholder="18.00"
                  className="w-full text-xs font-mono font-bold pl-7 pr-14 py-2 border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none tabular-nums"
                />
                <span className="absolute right-3 top-2 text-gray-500 font-mono text-[11px]">LPA</span>
              </div>
            </div>

            <div>
              <label className="block text-gray-700 font-semibold mb-1" htmlFor="create-driveDate">Drive Date &amp; Time</label>
              <input
                type="datetime-local"
                id="create-driveDate" value={driveDate}
                onChange={(e) => setDriveDate(e.target.value)}
                className="w-full text-xs px-3 py-2 border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-gray-700 font-semibold mb-1" htmlFor="create-deadline">Application Deadline</label>
              <input type="datetime-local" id="create-deadline" value={applicationDeadline} onChange={event => setApplicationDeadline(event.target.value)} className="console-input" />
            </div>

            <div>
              <label className="block text-gray-700 font-semibold mb-1" htmlFor="create-venue">Venue *</label>
              <input
                type="text"
                id="create-venue" value={venue}
                onChange={(e) => setVenue(e.target.value)}
                required
                className="w-full text-xs px-3 py-2 border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-gray-700 font-semibold mb-1" htmlFor="create-hiring-process">Hiring Process</label>
              <textarea id="create-hiring-process" value={hiringProcess} onChange={event => setHiringProcess(event.target.value)} rows={3} className="w-full border rounded p-2" placeholder="Assessment and interview rounds" />
            </div>
          </div>

          <div className="bg-white border border-[#E5E7EB] rounded p-4 space-y-3.5 shadow-xs">
            <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-2 font-bold text-[#111827] uppercase tracking-wider text-[11px]">
              <GraduationCap className="w-3.5 h-3.5 text-gray-600" />
              <span>2. Academic Eligibility</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {criteriaFields.map((f) => (
                <div key={f.key}>
                  <label htmlFor={`create-${f.key}`} className="block text-gray-700 font-semibold mb-1">{f.label}</label>
                  <input
                    type="number"
                    step={f.step}
                    min="0"
                    max={f.max}
                    id={`create-${f.key}`} value={f.value}
                    onChange={(e) => f.onChange(e.target.value)}
                    required={f.required}
                    className="w-full text-xs font-mono font-bold px-3 py-2 border border-[#E5E7EB] rounded focus:border-[#111827] focus:outline-none tabular-nums"
                  />
                </div>
              ))}
            </div>

            <fieldset>
              <legend className="block text-gray-700 font-semibold mb-1">Graduation Year</legend>
              <div className="flex flex-wrap gap-3">{GRADUATION_YEARS.map(year => <label key={year} className="flex gap-1"><input type="checkbox" checked={graduationYears.includes(year)} onChange={e => setGraduationYears(prev => e.target.checked ? [...prev, year] : prev.filter(y => y !== year))} />{year}</label>)}</div>
            </fieldset>

            <fieldset>
              <div className="flex items-center justify-between mb-1.5">
                <legend className="text-gray-700 font-semibold">Eligible Departments *</legend>
                <div className="flex items-center gap-2 text-[10px]">
                  <button
                    type="button"
                    onClick={() => {
                      markDirty();
                      setSelectedDeptIds(
                        selectedDeptIds.length === departments.length
                          ? []
                          : departments.map((d) => d.id)
                      );
                    }}
                    className="text-blue-600 hover:text-blue-800 font-medium cursor-pointer"
                  >
                    {selectedDeptIds.length === departments.length ? "Clear" : "Select All"}
                  </button>
                  <span className="text-gray-500">
                    {selectedDeptIds.length}/{departments.length}
                  </span>
                </div>
              </div>
              <div className="p-2.5 bg-slate-50 border border-[#E5E7EB] rounded space-y-1.5 custom-scrollbar">
                {departments.map((dept) => (
                  <label
                    key={dept.id}
                    className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer hover:text-[#111827] select-none"
                  >
                    <input
                      type="checkbox"
                      checked={selectedDeptIds.includes(dept.id)}
                      onChange={() => toggleDepartment(dept.id)}
                      className="rounded border-gray-300 text-[#111827] focus:ring-0"
                    />
                    <span className="font-medium">{dept.name}</span>
                    <span className="text-[10px] font-mono text-gray-500 ml-auto">({dept.code})</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="p-2.5 bg-amber-50 border border-amber-200 rounded text-[11px] text-amber-900 leading-relaxed">
              <strong>DKTE Clause 4.2 Policy:</strong> Previously placed students are excluded from this drive's eligibility pool.
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between">
          <button
            type="button"
            disabled={isSubmitting}
          onClick={requestClose}
            className="console-button console-button-secondary"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="console-button console-button-primary"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Drive...</span>
              </>
            ) : (
              <span>Create drive</span>
            )}
          </button>
        </div>
        </fieldset>
      </form>
    </dialog>
  );
}
