import React, { useState, useEffect, useRef } from "react";
import { X, UserPlus, Edit3, Loader2, AlertCircle } from "lucide-react";

export default function StudentFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData = null,
  departments = [],
}) {
  const dialogRef = useRef(null);
  const busyRef = useRef(false);
  const dirtyRef = useRef(false);
  const initializedRef = useRef(null);
  const isEditMode = Boolean(initialData);

  const [formData, setFormData] = useState({
    PRN: "",
    name: "",
    email: "",
    departmentId: departments[0]?.id || "",
    graduationYear: 2026,
    academicPathway: "HSC",
    CGPA: "",
    tenthPercentage: "",
    twelfthPercentage: "",
    diplomaPercentage: "",
    activeBacklogs: 0,
  });

  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  // Populate form with initial data when editing or reset for creation
  useEffect(() => {
    if (!isOpen) { initializedRef.current = null; return; }
    const key = initialData?.id ?? "new";
    if (initializedRef.current === key) return;
    initializedRef.current = key;
    dirtyRef.current = false;
    if (initialData) {
      setFormData({
        PRN: initialData.prn || initialData.PRN || "",
        name: initialData.name || "",
        email: initialData.email || "",
        departmentId:
          initialData.departmentId ||
          departments.find((d) => d.code === initialData.deptCode)?.id ||
          departments[0]?.id ||
          "",
        graduationYear: initialData.graduationYear || 2026,
        academicPathway: initialData.academicPathway || "HSC",
        CGPA: initialData.cgpa ?? initialData.CGPA ?? "",
        tenthPercentage:
          initialData.tenthPercentage !== null && initialData.tenthPercentage !== undefined
            ? initialData.tenthPercentage
            : "",
        twelfthPercentage:
          initialData.twelfthPercentage !== null && initialData.twelfthPercentage !== undefined
            ? initialData.twelfthPercentage
            : "",
        diplomaPercentage:
          initialData.diplomaPercentage !== null && initialData.diplomaPercentage !== undefined
            ? initialData.diplomaPercentage
            : "",
        activeBacklogs: initialData.backlogs ?? initialData.activeBacklogs ?? 0,
      });
    } else {
      setFormData({
        PRN: "",
        name: "",
        email: "",
        departmentId: departments[0]?.id || "",
        graduationYear: 2026,
        academicPathway: "HSC",
        CGPA: "",
        tenthPercentage: "",
        twelfthPercentage: "",
        diplomaPercentage: "",
        activeBacklogs: 0,
      });
    }
    setErrors({});
    setSubmitError(null);
  }, [initialData, departments, isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!isOpen || !dialog) return;
    const opener = document.activeElement;
    if (!dialog.open) dialog.showModal();
    return () => {
      dialog.close();
      if (opener?.isConnected) opener.focus();
    };
  }, [isOpen]);

  const requestClose = () => {
    if (busyRef.current) return;
    if (dirtyRef.current && !window.confirm("Discard unsaved student changes?")) return;
    onClose();
  };

  if (!isOpen) return null;

  const handleChange = (e) => {
    dirtyRef.current = true;
    const { name, value } = e.target;
    const nextValue = name === "PRN" ? value.replace(/\s+/g, "").toUpperCase() : value;
    setFormData((prev) => ({ ...prev, [name]: nextValue }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const validate = () => {
    const newErrors = {};

    if (!formData.PRN.trim()) {
      newErrors.PRN = "PRN is required.";
    }

    if (!formData.name.trim()) {
      newErrors.name = "Candidate name is required.";
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim() || !emailRegex.test(formData.email)) {
      newErrors.email = "Valid institutional email is required.";
    }

    if (!formData.departmentId) {
      newErrors.departmentId = "Department selection is required.";
    }

    const cgpa = Number(formData.CGPA);
    if (formData.CGPA !== "" && (isNaN(cgpa) || cgpa < 0 || cgpa > 10)) {
      newErrors.CGPA = "CGPA must be between 0.00 and 10.00.";
    }

    const tenth = Number(formData.tenthPercentage);
    if (formData.tenthPercentage === "" || isNaN(tenth) || tenth < 0 || tenth > 100) {
      newErrors.tenthPercentage = "10th percentage is required (0–100%).";
    }

    if (formData.academicPathway === "HSC") {
      const twelfth = Number(formData.twelfthPercentage);
      if (formData.twelfthPercentage === "" || isNaN(twelfth) || twelfth < 0 || twelfth > 100) {
        newErrors.twelfthPercentage = "12th percentage is required for HSC pathway (0–100%).";
      }
    } else if (formData.academicPathway === "DIPLOMA") {
      const diploma = Number(formData.diplomaPercentage);
      if (formData.diplomaPercentage === "" || isNaN(diploma) || diploma < 0 || diploma > 100) {
        newErrors.diplomaPercentage = "Diploma percentage is required for DIPLOMA pathway (0–100%).";
      }
    }

    const backlogs = Number(formData.activeBacklogs);
    if (isNaN(backlogs) || backlogs < 0 || !Number.isInteger(backlogs)) {
      newErrors.activeBacklogs = "Backlogs must be a non-negative integer.";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (busyRef.current || !validate()) return;
    busyRef.current = true;

    setIsSubmitting(true);
    setSubmitError(null);

    const normalizedPRN = formData.PRN.replace(/\s+/g, "").toUpperCase();
    const payload = {
      PRN: normalizedPRN,
      password: normalizedPRN,
      name: formData.name.trim(),
      email: formData.email.trim().toLowerCase(),
      departmentId: Number(formData.departmentId),
      graduationYear: Number(formData.graduationYear),
      academicPathway: formData.academicPathway,
      CGPA: formData.CGPA !== "" ? Number(formData.CGPA) : null,
      tenthPercentage: Number(formData.tenthPercentage),
      twelfthPercentage:
        formData.academicPathway === "HSC" ? Number(formData.twelfthPercentage) : null,
      diplomaPercentage:
        formData.academicPathway === "DIPLOMA" ? Number(formData.diplomaPercentage) : null,
      activeBacklogs: Number(formData.activeBacklogs) || 0,
    };

    try {
      await onSubmit(payload);
      onClose();
    } catch (err) {
      console.error("Student form submission error:", err);
      setSubmitError(err.message || "Failed to save student record.");
    } finally {
      busyRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <dialog ref={dialogRef} aria-labelledby="student-form-title" onCancel={e => { e.preventDefault(); requestClose(); }} className="console-form console-dialog m-auto p-0 w-[672px] max-w-[95vw] bg-white border rounded-lg max-h-[90vh] overflow-hidden">
      <div className="flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#E5E7EB] flex items-center justify-between bg-white flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded bg-gray-100 flex items-center justify-center text-gray-800">
              {isEditMode ? <Edit3 className="w-4 h-4 text-blue-600" /> : <UserPlus className="w-4 h-4 text-gray-800" />}
            </div>
            <div>
              <h2 id="student-form-title" className="text-sm font-bold text-gray-900 tracking-tight">
                {isEditMode ? `Edit student: ${formData.name || formData.PRN}` : "Add student"}
              </h2>
              <p className="text-[11px] text-gray-500">
                {isEditMode
                  ? "Update academic metrics, department, or contact information."
                  : "Manually onboard a student record into the placement directory without CSV."}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={requestClose}
            aria-label="Close student form"
            disabled={isSubmitting}
            className="text-gray-400 hover:text-gray-600 p-1.5 rounded transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5 overflow-y-auto flex-1">
          {submitError && (
            <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          <fieldset disabled={isSubmitting} className="space-y-5">
          {/* Section 1: Candidate Identity */}
          <div>
            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider mb-3">
              1. Candidate Identity & Contact
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="student-PRN" className="block text-xs font-medium text-gray-700 mb-1">
                  PRN (Permanent Reg. No.) *
                </label>
                <input
                  type="text"
                  name="PRN"
                  id="student-PRN"
                  aria-invalid={Boolean(errors.PRN)}
                  aria-describedby={errors.PRN ? "student-PRN-error" : !isEditMode ? "student-PRN-hint" : undefined}
                  disabled={isEditMode}
                  value={formData.PRN}
                  onChange={handleChange}
                  placeholder="e.g. 22CS050"
                  className={`w-full text-xs px-3 py-2 border rounded font-mono ${
                    isEditMode ? "bg-gray-100 text-gray-500 cursor-not-allowed border-gray-300" : "border-gray-300 focus:border-gray-900"
                  }`}
                />
                {errors.PRN ? (
                  <p id="student-PRN-error" className="text-[11px] text-rose-600 mt-0.5">{errors.PRN}</p>
                ) : !isEditMode ? (
                  <p id="student-PRN-hint" className="text-[11px] text-gray-500 mt-0.5">
                    Initial login password is set to this uppercase PRN.
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="student-name" className="block text-xs font-medium text-gray-700 mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  name="name"
                  id="student-name"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "student-name-error" : undefined}
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="e.g. Rohan Patil"
                  className="w-full text-xs px-3 py-2 border border-gray-300 rounded focus:border-gray-900"
                />
                {errors.name && <p id="student-name-error" className="text-[11px] text-rose-600 mt-0.5">{errors.name}</p>}
              </div>

              <div>
                <label htmlFor="student-email" className="block text-xs font-medium text-gray-700 mb-1">
                  Email Address *
                </label>
                <input
                  type="email"
                  name="email"
                  id="student-email"
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "student-email-error" : undefined}
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="rohan.p@dkte.ac.in"
                  className="w-full text-xs px-3 py-2 border border-gray-300 rounded focus:border-gray-900"
                />
                {errors.email && <p id="student-email-error" className="text-[11px] text-rose-600 mt-0.5">{errors.email}</p>}
              </div>
            </div>
          </div>

          {/* Section 2: Department & Academic Pathway */}
          <div>
            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider mb-3">
              2. Department & Academic Pathway
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="student-departmentId" className="block text-xs font-medium text-gray-700 mb-1">
                  Department / Branch *
                </label>
                <select
                  name="departmentId"
                  id="student-departmentId"
                  aria-invalid={Boolean(errors.departmentId)}
                  aria-describedby={errors.departmentId ? "student-departmentId-error" : undefined}
                  value={formData.departmentId}
                  onChange={handleChange}
                  className="w-full text-xs px-3 py-2 border border-gray-300 rounded bg-white focus:border-gray-900"
                >
                  <option value="">Select Department</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </option>
                  ))}
                </select>
                {errors.departmentId && (
                  <p id="student-departmentId-error" className="text-[11px] text-rose-600 mt-0.5">{errors.departmentId}</p>
                )}
              </div>

              <div>
                <label htmlFor="student-graduationYear" className="block text-xs font-medium text-gray-700 mb-1">
                  Graduation Year *
                </label>
                <select
                  name="graduationYear"
                  id="student-graduationYear"
                  aria-invalid={Boolean(errors.graduationYear)}
                  aria-describedby={errors.graduationYear ? "student-graduationYear-error" : undefined}
                  value={formData.graduationYear}
                  onChange={handleChange}
                  className="w-full text-xs px-3 py-2 border border-gray-300 rounded bg-white focus:border-gray-900"
                >
                  <option value={2025}>Batch 2025</option>
                  <option value={2026}>Batch 2026</option>
                  <option value={2027}>Batch 2027</option>
                </select>
              </div>

              <fieldset>
                <legend className="block text-xs font-medium text-gray-700 mb-1">
                  Academic Pathway *
                </legend>
                <div className="grid grid-cols-2 gap-2 mt-0.5">
                  <button
                    type="button"
                    aria-pressed={formData.academicPathway === "HSC"}
                    onClick={() => { dirtyRef.current = true; setFormData(prev => ({ ...prev, academicPathway: "HSC" })); }}
                    className={`py-1.5 text-xs font-semibold rounded border transition ${
                      formData.academicPathway === "HSC"
                        ? "bg-gray-900 text-white border-gray-900"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    12th (HSC)
                  </button>
                  <button
                    type="button"
                    aria-pressed={formData.academicPathway === "DIPLOMA"}
                    onClick={() => { dirtyRef.current = true; setFormData(prev => ({ ...prev, academicPathway: "DIPLOMA" })); }}
                    className={`py-1.5 text-xs font-semibold rounded border transition ${
                      formData.academicPathway === "DIPLOMA"
                        ? "bg-gray-900 text-white border-gray-900"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    Diploma
                  </button>
                </div>
              </fieldset>
            </div>
          </div>

          {/* Section 3: Performance Metrics & Scores */}
          <div>
            <h3 className="text-xs font-bold text-gray-800 uppercase tracking-wider mb-3">
              3. Performance Metrics & Academic Scores
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="student-CGPA" className="block text-xs font-medium text-gray-700 mb-1">
                  CGPA (0.00 – 10.00)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  name="CGPA"
                  id="student-CGPA"
                  aria-invalid={Boolean(errors.CGPA)}
                  aria-describedby={errors.CGPA ? "student-CGPA-error" : undefined}
                  value={formData.CGPA}
                  onChange={handleChange}
                  placeholder="8.50"
                  className="w-full text-xs px-3 py-2 border border-gray-300 rounded tabular-nums focus:border-gray-900"
                />
                {errors.CGPA && <p id="student-CGPA-error" className="text-[11px] text-rose-600 mt-0.5">{errors.CGPA}</p>}
              </div>

              <div>
                <label htmlFor="student-activeBacklogs" className="block text-xs font-medium text-gray-700 mb-1">
                  Active Backlogs
                </label>
                <input
                  type="number"
                  min="0"
                  name="activeBacklogs"
                  id="student-activeBacklogs"
                  aria-invalid={Boolean(errors.activeBacklogs)}
                  aria-describedby={errors.activeBacklogs ? "student-activeBacklogs-error" : undefined}
                  value={formData.activeBacklogs}
                  onChange={handleChange}
                  placeholder="0"
                  className="w-full text-xs px-3 py-2 border border-gray-300 rounded tabular-nums focus:border-gray-900"
                />
                {errors.activeBacklogs && (
                  <p id="student-activeBacklogs-error" className="text-[11px] text-rose-600 mt-0.5">{errors.activeBacklogs}</p>
                )}
              </div>

              <div>
                <label htmlFor="student-tenthPercentage" className="block text-xs font-medium text-gray-700 mb-1">
                  10th Percentage (%) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  name="tenthPercentage"
                  id="student-tenthPercentage"
                  aria-invalid={Boolean(errors.tenthPercentage)}
                  aria-describedby={errors.tenthPercentage ? "student-tenthPercentage-error" : undefined}
                  value={formData.tenthPercentage}
                  onChange={handleChange}
                  placeholder="85.50"
                  className="w-full text-xs px-3 py-2 border border-gray-300 rounded tabular-nums focus:border-gray-900"
                />
                {errors.tenthPercentage && (
                  <p id="student-tenthPercentage-error" className="text-[11px] text-rose-600 mt-0.5">{errors.tenthPercentage}</p>
                )}
              </div>

              {formData.academicPathway === "HSC" ? (
                <div>
                  <label htmlFor="student-twelfthPercentage" className="block text-xs font-medium text-gray-700 mb-1">
                    12th Percentage (%) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    name="twelfthPercentage"
                  id="student-twelfthPercentage"
                  aria-invalid={Boolean(errors.twelfthPercentage)}
                  aria-describedby={errors.twelfthPercentage ? "student-twelfthPercentage-error" : undefined}
                    value={formData.twelfthPercentage}
                    onChange={handleChange}
                    placeholder="82.40"
                    className="w-full text-xs px-3 py-2 border border-gray-300 rounded tabular-nums focus:border-gray-900"
                  />
                  {errors.twelfthPercentage && (
                    <p id="student-twelfthPercentage-error" className="text-[11px] text-rose-600 mt-0.5">{errors.twelfthPercentage}</p>
                  )}
                </div>
              ) : (
                <div>
                  <label htmlFor="student-diplomaPercentage" className="block text-xs font-medium text-gray-700 mb-1">
                    Diploma Percentage (%) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    name="diplomaPercentage"
                  id="student-diplomaPercentage"
                  aria-invalid={Boolean(errors.diplomaPercentage)}
                  aria-describedby={errors.diplomaPercentage ? "student-diplomaPercentage-error" : undefined}
                    value={formData.diplomaPercentage}
                    onChange={handleChange}
                    placeholder="84.20"
                    className="w-full text-xs px-3 py-2 border border-gray-300 rounded tabular-nums focus:border-gray-900"
                  />
                  {errors.diplomaPercentage && (
                    <p id="student-diplomaPercentage-error" className="text-[11px] text-rose-600 mt-0.5">{errors.diplomaPercentage}</p>
                  )}
                </div>
              )}
            </div>
          </div>

          </fieldset>
          {/* Footer Actions */}
          <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={requestClose}
              disabled={isSubmitting}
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
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving Record...</span>
                </>
              ) : (
                <span>{isEditMode ? "Save changes" : "Add student"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
