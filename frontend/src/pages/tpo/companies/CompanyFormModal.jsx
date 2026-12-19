import React, { useEffect, useState } from "react";
import { X } from "lucide-react";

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
    }, [isOpen, initialData]);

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

        setIsSaving(true);

        try {
            await onSubmit(payload);
        } catch (err) {
            setError(err.message || "Unable to save company.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget && !isSaving) onClose();
            }}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="company-form-title"
                className="w-full max-w-lg bg-white rounded-lg border border-[#E5E7EB]"
            >
                <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
                    <div>
                        <h2 id="company-form-title" className="text-base font-bold text-gray-900">
                            {isEditing ? "Edit Company" : "Add Company"}
                        </h2>
                        <p className="text-xs text-gray-500 mt-1">
                            Enter the company's basic information.
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        disabled={isSaving}
                        className="p-2 rounded-md text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                        aria-label="Close modal"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="p-5 space-y-4">
                        {error && (
                            <div className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800">
                                {error}
                            </div>
                        )}

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                                Company Name <span className="text-rose-600">*</span>
                            </label>

                            <input
                                name="name"
                                value={form.name}
                                onChange={handleChange}
                                required
                                maxLength={150}
                                placeholder="e.g. Example Technologies"
                                className="w-full px-3 py-2.5 border border-gray-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-amber-300"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                                Website
                            </label>

                            <input
                                type="url"
                                name="website"
                                value={form.website}
                                onChange={handleChange}
                                placeholder="https://example.com"
                                className="w-full px-3 py-2.5 border border-gray-300 rounded-md text-sm outline-none focus:ring-2 focus:ring-amber-300"
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                                Description
                            </label>

                            <textarea
                                name="description"
                                value={form.description}
                                onChange={handleChange}
                                rows={4}
                                placeholder="Brief company description..."
                                className="w-full px-3 py-2.5 border border-gray-300 rounded-md text-sm outline-none resize-y focus:ring-2 focus:ring-amber-300"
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
                            onClick={onClose}
                            disabled={isSaving}
                            className="px-4 py-2 rounded-md border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            disabled={isSaving}
                            className="px-4 py-2 rounded-md bg-[#FECC00] hover:bg-[#EABD00] text-xs font-bold text-gray-900 disabled:opacity-60"
                        >
                            {isSaving ? "Saving..." : isEditing ? "Save Changes" : "Create Company"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}