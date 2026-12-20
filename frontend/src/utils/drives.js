export const DRIVE_STATUS_META = {
  UPCOMING: {
    label: "Upcoming",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    dotClass: "bg-amber-600",
  },
  ONGOING: {
    label: "Ongoing",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-200",
    dotClass: "bg-blue-600 animate-pulse motion-reduce:animate-none",
  },
  COMPLETED: {
    label: "Completed",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
  CANCELLED: {
    label: "Cancelled",
    badgeClass: "bg-red-50 text-red-800 border-red-200",
    dotClass: "bg-red-600",
  },
};

export const ALLOWED_STATUS_TRANSITIONS = {
  UPCOMING: ["ONGOING", "CANCELLED"],
  ONGOING: ["COMPLETED", "CANCELLED", "UPCOMING"],
  COMPLETED: [],
  CANCELLED: [],
};

export function formatCTC(lpa) {
  const num = Number(lpa);
  return lpa !== null && lpa !== undefined && lpa !== "" && Number.isFinite(num)
    ? `₹${num.toFixed(2)} LPA`
    : "—";
}

export function formatDriveDate(date, fallback = "Schedule TBD") {
  if (!date) return fallback;
  return new Date(date).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "DR";
}

export function getDeptLabel(student) {
  if (!student?.department) return student?.departmentCode || "—";
  if (typeof student.department === "string") return student.department;
  return student.department.name || student.department.code || "—";
}
