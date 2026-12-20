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
