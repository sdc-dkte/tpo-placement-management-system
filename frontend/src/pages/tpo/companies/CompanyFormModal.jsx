import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { useDialogModal } from "../../../hooks/useDialogModal";
import { useUnsavedClose } from "../../../hooks/useUnsavedClose";

const EMPTY_FORM = {
    name: "",
    website: "",
    description: "",
    isActive: true,
};

export default function CompanyFormModal({
    isOpen,
    onClose,
    onSubmit,
    initialData = null,
}) {
    const dialogRef = useRef(null);
    const busyRef = useRef(false);
    const { markDirty, resetDirty, requestClose } = useUnsavedClose(onClose, busyRef);
    useDialogModal(dialogRef, isOpen);
    const [form, setForm] = useState(EMPTY_FORM);
    const [error, setError] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    const isEditing = Boolean(initialData);

    useEffect(() => {
        if (!isOpen) return;

        setForm(
            initialData
                ? {
                    name: initialData.name || "",
                    website: initialData.website || "",
                    description: initialData.description || "",
                    isActive: initialData.isActive ?? true,
                }
                : EMPTY_FORM
        );

        setError("");
        resetDirty();
    }, [isOpen, initialData, resetDirty]);

    if (!isOpen) return null;

    const handleChange = (event) => {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");

        const name = form.name.trim();

        if (!name) {
            setError("Company name is required.");
            return;
        }

        const website = form.website.trim();

        if (website) {
            try {
                const parsed = new URL(website);

                if (!["http:", "https:"].includes(parsed.protocol)) {
                    setError("Website must use HTTP or HTTPS.");
                    return;
                }
            } catch {
                setError("Please enter a valid website URL.");
                return;
            }
        }

        const payload = {
            name,
            website: website || null,
            description: form.description.trim() || null,
            isActive: form.isActive,
        };

        if (busyRef.current) return;
        busyRef.current = true;
        setIsSaving(true);

        try {
            await onSubmit(payload);
        } catch (err) {
            setError(err.message || "Unable to save company.");
        } finally {
            busyRef.current = false;
            setIsSaving(false);
        }
    };

    return (
        <dialog ref={dialogRef} aria-labelledby="company-form-title" onCancel={event => { event.preventDefault(); requestClose(); }} onChangeCapture={markDirty} className="console-dialog console-form m-auto p-0 w-[512px] max-w-[95vw] max-h-[95dvh] overflow-hidden bg-white border">
            <div className="flex flex-col max-h-[95dvh]">
                <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                    <div>
                        <h2 id="company-form-title" tabIndex={-1} className="text-base font-bold text-gray-900">
                            {isEditing ? "Edit Company" : "Add Company"}
                        </h2>
                        <p className="text-xs text-gray-500 mt-1">
                            Enter the company's basic information.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={requestClose}
                        disabled={isSaving}
                        className="p-2 rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                        aria-label="Close modal"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <form onSubmit={handleSubmit} noValidate className="flex flex-col min-h-0">
                  <fieldset disabled={isSaving} className="flex flex-col min-h-0">
                    <div className="p-5 space-y-4 overflow-y-auto min-h-0">
                        {error && (
                            <div role="alert" className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800">
                                {error}
                            </div>
                        )}

                        <div>
                            <label htmlFor="company-name" className="block text-xs font-semibold text-gray-700 mb-1.5">
                                Company Name <span className="text-rose-600">*</span>
                            </label>

                            <input
                                id="company-name" name="name"
                                value={form.name}
                                onChange={handleChange}
                                required
                                maxLength={150}
                                placeholder="e.g. Example Technologies"
                                className="w-full px-3 py-2.5 border border-gray-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-slate-300"
                            />
                        </div>

                        <div>
                            <label htmlFor="company-website" className="block text-xs font-semibold text-gray-700 mb-1.5">
                                Website
                            </label>

                            <input
                                type="url"
                                id="company-website" name="website"
                                value={form.website}
                                onChange={handleChange}
                                placeholder="https://example.com"
                                className="w-full px-3 py-2.5 border border-gray-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-slate-300"
                            />
                        </div>

                        <div>
                            <label htmlFor="company-description" className="block text-xs font-semibold text-gray-700 mb-1.5">
                                Description
                            </label>

                            <textarea
                                id="company-description" name="description"
                                value={form.description}
                                onChange={handleChange}
                                rows={4}
                                placeholder="Brief company description..."
                                className="w-full px-3 py-2.5 border border-gray-300 rounded-md text-sm outline-none resize-y focus:ring-2 focus:ring-slate-300"
                            />
                        </div>

                        <label className="flex items-center gap-2 text-xs font-medium text-gray-700">
                            <input
                                type="checkbox"
                                checked={form.isActive}
                                onChange={(event) =>
                                    setForm((previous) => ({
                                        ...previous,
                                        isActive: event.target.checked,
                                    }))
                                }
                                className="accent-amber-500"
                            />
                            Company is active
                        </label>
                    </div>

                    <div className="px-5 py-4 border-t border-[#E5E7EB] flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={requestClose}
                            disabled={isSaving}
                            className="console-button console-button-secondary"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={isSaving}
                            className="console-button console-button-primary"
                        >
                            {isSaving ? "Saving..." : isEditing ? "Save Changes" : "Create Company"}
                        </button>
                    </div>
                  </fieldset>
                </form>
            </div>
        </dialog>
    );
}