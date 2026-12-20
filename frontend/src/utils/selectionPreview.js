export const MAX_PREVIEW_PRNS = 100;

export function parseSelectionPrns(text) {
  return text.replace(/^\uFEFF/, "").split(/[\s,;]+/).map(value => value.replace(/^"|"$/g, "").trim().toUpperCase()).filter(Boolean);
}

export function parsePrnUpload(text) {
  const prns = parseSelectionPrns(text);
  return prns[0] === "PRN" ? prns.slice(1) : prns;
}

export const selectionPreviewKey = ({ driveId, packageLPA, prns }) =>
  JSON.stringify([Number(driveId), Number(packageLPA), prns]);

export function validateSelectionPreview(data, request) {
  const invalid = () => { throw new Error("The preview response is incomplete or does not match these inputs. Preview again before saving."); };
  if (!request.prns.length || request.prns.length > MAX_PREVIEW_PRNS || !Number.isFinite(Number(request.packageLPA)) || Number(request.packageLPA) <= 0 ||
      !data || Number(data.driveId) !== Number(request.driveId) || Number(data.packageLPA) !== Number(request.packageLPA) ||
      !Array.isArray(data.results) || data.results.length !== request.prns.length || !data.summary) invalid();
  const counts = { total: data.results.length, ready: 0, blocked: 0, skipped: 0 };
  const ready = new Set();
  data.results.forEach((row, index) => {
    if (!row || typeof row.prn !== "string" || row.prn.trim().toUpperCase() !== request.prns[index].trim().toUpperCase() ||
        !["READY", "BLOCKED", "SKIPPED"].includes(row.outcome) || typeof row.reason !== "string" ||
        typeof row.message !== "string" || (row.reasons !== undefined && (!Array.isArray(row.reasons) || row.reasons.some(reason => typeof reason !== "string")))) invalid();
    if (row.outcome === "READY") {
      if (row.reason !== "ELIGIBLE" || ready.has(row.prn.trim().toUpperCase())) invalid();
      ready.add(row.prn.trim().toUpperCase());
    }
    counts[row.outcome.toLowerCase()]++;
  });
  if (Object.entries(counts).some(([key, value]) => data.summary[key] !== value)) invalid();
  return data;
}

export function readySelectionEntries(preview, request) {
  validateSelectionPreview(preview, request);
  return preview.results.filter(row => row.outcome === "READY").map(row => ({
    prn: row.prn.trim().toUpperCase(), packageLPA: Number(request.packageLPA),
  }));
}
