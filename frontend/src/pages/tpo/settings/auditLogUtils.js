const ACTION_META = {
  CREATE: { label: "Created", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  UPDATE: { label: "Updated", badgeClass: "bg-blue-50 text-blue-700 border-blue-200" },
  DELETE: { label: "Deleted", badgeClass: "bg-rose-50 text-rose-700 border-rose-200" },
  IMPORT: { label: "Imported", badgeClass: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  APPROVE: { label: "Approved", badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  REVOKE: { label: "Revoked", badgeClass: "bg-amber-50 text-amber-800 border-amber-200" },
  SEND: { label: "Sent", badgeClass: "bg-sky-50 text-sky-700 border-sky-200" },
  LOGIN: { label: "Signed in", badgeClass: "bg-slate-100 text-slate-700 border-slate-200" },
};

const ENTITY_LABELS = {
  Company: "Company",
  PlacementDrive: "Placement drive",
  Student: "Student",
  StudentSelection: "Student selection",
  StudentDocument: "Student document",
  StudentImportBatch: "Import batch",
};

export function getAuditActionMeta(action) {
  return ACTION_META[action] || {
    label: action || "Unknown",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
  };
}

export function getAuditEntityLabel(entity) {
  if (!entity) return "Unknown";
  return ENTITY_LABELS[entity] || entity;
}

export function formatAuditTimestamp(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

export function formatAccountDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function formatFieldValue(value) {
  if (value === undefined || value === null || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" || typeof value === "number") return String(value);
  return JSON.stringify(value);
}

export function buildAuditDiffRows(oldData, newData) {
  const hasOld = isPlainObject(oldData);
  const hasNew = isPlainObject(newData);

  if (!hasOld && !hasNew) return [];

  const keys = Array.from(new Set([
    ...(hasOld ? Object.keys(oldData) : []),
    ...(hasNew ? Object.keys(newData) : []),
  ])).sort();

  const rows = [];
  for (const field of keys) {
    const before = hasOld ? oldData[field] : undefined;
    const after = hasNew ? newData[field] : undefined;
    if (hasOld && hasNew && JSON.stringify(before) === JSON.stringify(after)) {
      continue;
    }
    rows.push({
      field,
      before: formatFieldValue(before),
      after: formatFieldValue(after),
    });
  }
  return rows;
}
