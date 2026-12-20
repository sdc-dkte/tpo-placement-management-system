import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

test("drive actions use merged backend routes and propagate stale-version errors", async () => {
  const server = await createServer({ root: fileURLToPath(new URL("../", import.meta.url)), configFile: false, envDir: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false } });
  const originalFetch = globalThis.fetch;
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const calls = [];
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: () => null } });
  globalThis.fetch = async (url, config) => {
    calls.push({ url, method: config.method, body: config.body ? JSON.parse(config.body) : undefined });
    if (config.body?.includes('"expectedVersion":2')) return new Response(JSON.stringify({ message: "Reload and try again.", error: { code: "STALE_SELECTION_VERSION" } }), { status: 409 });
    return new Response(JSON.stringify({ success: true, data: { version: 3 } }));
  };
  try {
    const api = await server.ssrLoadModule("/src/api/drives.js");
    await api.getStudentDriveEligibilityApi(9, 42);
    await api.approveDriveExceptionApi(9, 42, { reasonCode: "RECRUITER_APPROVAL" });
    await api.revokeDriveExceptionApi(9, 42, { reasonCode: "RECRUITER_WITHDREW_APPROVAL" });
    await api.getSelectionApi(7);
    await api.correctSelectionApi(7, { action: "VOID", reasonCode: "DATA_ENTRY_ERROR", expectedVersion: 3 });
    assert.deepEqual(calls.map(({ url, method }) => [url, method]), [
      ["/api/v1/eligibility/drives/9/students/42", "GET"],
      ["/api/v1/eligibility/drives/9/students/42/exception", "POST"],
      ["/api/v1/eligibility/drives/9/students/42/exception/revoke", "POST"],
      ["/api/v1/selections/7", "GET"],
      ["/api/v1/selections/7/corrections", "POST"],
    ]);
    assert.deepEqual(calls[4].body, { action: "VOID", reasonCode: "DATA_ENTRY_ERROR", expectedVersion: 3 });
    await api.previewSelectionsApi({ driveId: "2", packageLPA: "9", prns: ["24UIT123"] });
    assert.deepEqual(calls[5], { url: "/api/v1/selections/preview", method: "POST", body: { driveId: 2, packageLPA: 9, prns: ["24UIT123"] } });
    await api.getDriveEmailCampaignsApi(9);
    assert.deepEqual(calls[6], { url: "/api/v1/email-campaigns?driveId=9&status=DRAFT&limit=100", method: "GET", body: undefined });
    await assert.rejects(api.correctSelectionApi(7, { action: "VOID", reasonCode: "DATA_ENTRY_ERROR", expectedVersion: 2 }), error => error.status === 409 && error.data.error.code === "STALE_SELECTION_VERSION");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalStorage === undefined) delete globalThis.localStorage;
    else Object.defineProperty(globalThis, "localStorage", originalStorage);
    await server.close();
  }
});

test("CTC filtering includes later API pages and paginates the matching drives", async () => {
  const server = await createServer({ root: fileURLToPath(new URL("../", import.meta.url)), configFile: false, envDir: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false } });
  const originalFetch = globalThis.fetch;
  const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const calls = [];
  const packages = [null, "invalid", 0, -1, 5.99, 6, 10, 10.01];
  const drives = Array.from({ length: 205 }, (_, i) => ({ id: i + 1, packageLPA: packages[i % packages.length] }));
  let failedPage = null;
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: () => null } });
  globalThis.fetch = async url => {
    const params = new URL(url, "http://localhost").searchParams;
    calls.push(params);
    const page = Number(params.get("page"));
    const limit = Number(params.get("limit"));
    if (page === failedPage) return new Response(JSON.stringify({ message: "Drive page unavailable." }), { status: 503 });
    return new Response(JSON.stringify({ data: drives.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: drives.length, totalPages: Math.ceil(drives.length / limit) } }));
  };
  try {
    const api = await server.ssrLoadModule("/src/api/drives.js");
    const options = { status: "UPCOMING", search: "Engineer", sortBy: "driveDate", sortOrder: "asc", page: 2, limit: 20 };
    const high = await api.getDrivePageApi({ ...options, ctcRange: "high" });
    const expectedHigh = drives.filter(drive => Number(drive.packageLPA) > 10);
    assert.deepEqual(high.data, expectedHigh.slice(20));
    assert.deepEqual(high.pagination, { page: 2, limit: 20, total: expectedHigh.length, totalPages: 2 });
    assert.ok(high.data.some(drive => drive.id > 100));
    assert.deepEqual(calls.map(params => params.get("page")), ["1", "2", "3"]);
    assert.ok(calls.every(params => params.get("status") === "UPCOMING" && params.get("search") === "Engineer" && params.get("sortBy") === "driveDate" && params.get("sortOrder") === "asc"));

    const mid = await api.getDrivePageApi({ ctcRange: "mid", limit: 100 });
    assert.deepEqual(mid.data, drives.filter(drive => [6, 10].includes(drive.packageLPA)));
    const low = await api.getDrivePageApi({ ctcRange: "low", limit: 100, page: 99 });
    assert.deepEqual(low.data, drives.filter(drive => drive.packageLPA === 5.99));
    assert.equal(low.pagination.page, 1);

    calls.length = 0;
    const unfiltered = await api.getDrivePageApi(options);
    assert.deepEqual(unfiltered.data, drives.slice(20, 40));
    assert.equal(calls.length, 1);

    failedPage = 2;
    await assert.rejects(api.getDrivePageApi({ ctcRange: "high" }), /Drive page unavailable/);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalStorage === undefined) delete globalThis.localStorage;
    else Object.defineProperty(globalThis, "localStorage", originalStorage);
    await server.close();
  }
});
