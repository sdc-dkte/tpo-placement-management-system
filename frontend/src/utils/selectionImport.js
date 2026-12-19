// Groups the shared-CTC API into bounded requests, retaining every acknowledged result.
export async function recordSelectionBatches(entries, request, onProgress = () => {}) {
  const groups = new Map();
  for (const entry of entries) {
    const amount = Number(entry.packageLPA);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error("Every student needs a positive confirmed CTC.");
    if (!groups.has(amount)) groups.set(amount, []);
    groups.get(amount).push(entry.prn);
  }
  const batches = [...groups].flatMap(([packageLPA, prns]) => {
    const chunks = [];
    for (let i = 0; i < prns.length; i += 100) chunks.push({ packageLPA, prns: prns.slice(i, i + 100) });
    return chunks;
  });
  const results = [];
  for (let i = 0; i < batches.length; i++) {
    const batch = batches[i];
    try {
      const response = await request(batch);
      if (!Array.isArray(response?.data?.results)) throw new Error("Server did not return individual outcomes.");
      results.push(...response.data.results);
      onProgress(results.length, entries.length);
    } catch (error) {
      // A lost response may follow a committed write. Never claim these failed or
      // automatically retry them; the next preview resolves already-recorded PRNs.
      results.push(...batch.prns.map(prn => ({ prn, status: "UNKNOWN", message: `Outcome unconfirmed: ${error.message}. Review again before retrying.` })));
      results.push(...batches.slice(i + 1).flatMap(b => b.prns.map(prn => ({ prn, status: "PENDING", message: "Not submitted. Review again to continue." }))));
      break;
    }
  }
  return {
    results, total: results.length,
    successful: results.filter(r => r.status === "SUCCESS").length,
    skipped: results.filter(r => r.status === "SKIPPED").length,
    failed: results.filter(r => r.status === "FAILED").length,
    unresolved: results.filter(r => ["UNKNOWN", "PENDING"].includes(r.status)).length,
  };
}
