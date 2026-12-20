import test from "node:test";
import assert from "node:assert/strict";
import { collectPages } from "../src/utils/pagination.js";

test("all pages are retained instead of silently dropping records after 100", async () => {
  const calls = [];
  const result = await collectPages(async page => {
    calls.push(page);
    return { data: Array.from({ length: page === 3 ? 35 : 100 }, (_, i) => (page - 1) * 100 + i), pagination: { totalPages: 3, total: 235 } };
  });
  assert.equal(result.data.length, 235); assert.equal(new Set(result.data).size, 235);
  assert.deepEqual(calls, [1, 2, 3]);
});

test("a failed later page is surfaced instead of presenting an incomplete roster", async () => {
  await assert.rejects(collectPages(async page => {
    if (page === 2) throw new Error("Roster request failed");
    return { data: [1], pagination: { totalPages: 2 } };
  }), /Roster request failed/);
});

test("page navigation always includes the current page and reachable neighbors", async () => {
  const { visiblePages } = await import("../src/utils/pagination.js");
  for (let total = 1; total <= 50; total++) {
    for (let current = 1; current <= total; current++) {
      const pages = visiblePages(current, total).filter(Number.isInteger);
      assert.ok(pages.includes(current));
      assert.ok(pages.includes(1) && pages.includes(total));
      if (current > 1) assert.ok(pages.includes(current - 1));
      if (current < total) assert.ok(pages.includes(current + 1));
      assert.equal(new Set(pages).size, pages.length);
      assert.ok(pages.length <= 7);
    }
  }
  assert.deepEqual(visiblePages(9, 0), [1]);
});
