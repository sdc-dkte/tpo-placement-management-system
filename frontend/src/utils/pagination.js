export async function collectPages(fetchPage) {
  const first = await fetchPage(1);
  const data = [...(first.data || [])];
  for (let page = 2; page <= (first.pagination?.totalPages || 1); page++) {
    const next = await fetchPage(page);
    data.push(...(next.data || []));
  }
  return { ...first, data };
}

export function visiblePages(currentPage, totalPages) {
  const total = Math.max(1, totalPages);
  const current = Math.max(1, Math.min(currentPage, total));
  const pages = new Set([1, total]);
  for (let page = Math.max(1, current - 1); page <= Math.min(total, current + 1); page++) pages.add(page);
  const result = [];
  for (const page of [...pages].sort((a, b) => a - b)) {
    const previous = result.at(-1);
    if (previous && page - previous === 2) result.push(previous + 1);
    else if (previous && page - previous > 2) result.push("gap-" + page);
    result.push(page);
  }
  return result;
}
