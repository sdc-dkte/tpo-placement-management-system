import React from "react";
import { Globe, BriefcaseBusiness, CalendarDays, ArrowUpRight } from "lucide-react";
import { motion as Motion } from "framer-motion";

function getInitials(name = "") {
    return name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() || "")
        .join("");
}

export default function CompanyCard({ company, onView }) {
    const {
        name,
        website,
        description,
        isActive,
        jobRoleCount = 0,
        driveCount = 0,
    } = company;

    return (
        <Motion.article
            whileHover={{ y: -2 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="bg-white border border-[#E5E7EB] rounded-lg p-5 flex flex-col min-w-0 transition-colors hover:border-gray-300"
        >
            <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 shrink-0 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-sm font-bold text-slate-700">
                        {getInitials(name)}
                    </div>

                    <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-gray-900 truncate">
                            {name}
                        </h3>

                        <span
                            className={`inline-flex mt-1 items-center gap-1.5 text-[11px] font-semibold ${isActive ? "text-emerald-700" : "text-gray-500"
                                }`}
                        >
                            <span
                                className={`w-1.5 h-1.5 rounded-full ${isActive ? "bg-emerald-500" : "bg-gray-400"
                                    }`}
                            />
                            {isActive ? "Active" : "Inactive"}
                        </span>
                    </div>
                </div>

                <button
                    type="button"
                    onClick={() => onView(company)}
                    aria-label={`View ${name}`}
                    className="p-2 rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-900"
                >
                    <ArrowUpRight className="w-4 h-4" />
                </button>
            </div>

            {website ? (
                <a
                    href={website}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-4 flex items-center gap-2 text-xs text-blue-700 hover:underline truncate"
                >
                    <Globe className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{website}</span>
                </a>
            ) : (
                <p className="mt-4 text-xs text-gray-400">No website provided</p>
            )}

            <p className="mt-3 text-xs text-gray-600 leading-5 line-clamp-2 min-h-10">
                {description || "No company description provided."}
            </p>

            <div className="mt-5 pt-4 border-t border-[#E5E7EB] grid grid-cols-2 gap-3">
                <div className="flex items-center gap-2">
                    <BriefcaseBusiness className="w-4 h-4 text-gray-400" />
                    <div>
                        <p className="text-sm font-bold text-gray-900 tabular-nums">
                            {jobRoleCount}
                        </p>
                        <p className="text-[11px] text-gray-500">Job Roles</p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    <CalendarDays className="w-4 h-4 text-gray-400" />
                    <div>
                        <p className="text-sm font-bold text-gray-900 tabular-nums">
                            {driveCount}
                        </p>
                        <p className="text-[11px] text-gray-500">Campus Drives</p>
                    </div>
                </div>
            </div>

            <button
                type="button"
                onClick={() => onView(company)}
                className="mt-4 w-full border border-gray-300 rounded-md px-3 py-2 text-xs font-semibold text-gray-700 transition-colors hover:bg-gray-50"
            >
                View Company Details
            </button>
        </Motion.article>
    );
}