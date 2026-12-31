import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

import {
  buildAuditDiffRows,
  formatAccountDate,
  formatAuditTimestamp,
  formatFieldValue,
  getAuditActionMeta,
  getAuditEntityLabel,
} from "../src/pages/tpo/settings/auditLogUtils.js";

test("audit log action metadata maps known actions and falls back safely", () => {
  assert.equal(getAuditActionMeta("CREATE").label, "Created");
  assert.equal(getAuditActionMeta("REVOKE").label, "Revoked");
  assert.equal(getAuditActionMeta("CUSTOM_ACTION").label, "CUSTOM_ACTION");
  assert.equal(getAuditActionMeta("").label, "Unknown");
});

test("audit log entity labels humanize backend entities", () => {
  assert.equal(getAuditEntityLabel("PlacementDrive"), "Placement drive");
  assert.equal(getAuditEntityLabel("StudentImportBatch"), "Import batch");
  assert.equal(getAuditEntityLabel("OtherEntity"), "OtherEntity");
  assert.equal(getAuditEntityLabel(null), "Unknown");
});

test("date and field formatters handle empty and invalid inputs", () => {
  assert.equal(formatAuditTimestamp(null), "—");
  assert.equal(formatAuditTimestamp("not-a-date"), "—");
  assert.match(formatAuditTimestamp("2026-12-28T10:30:00.000Z"), /2026/);
  assert.equal(formatAccountDate(""), "—");
  assert.match(formatAccountDate("2026-10-20T05:33:45.000Z"), /Oct/);
  assert.equal(formatFieldValue(null), "—");
  assert.equal(formatFieldValue(""), "—");
  assert.equal(formatFieldValue(true), "Yes");
  assert.equal(formatFieldValue(false), "No");
  assert.equal(formatFieldValue({ a: 1 }), '{"a":1}');
});

test("buildAuditDiffRows returns only changed fields for updates", () => {
  const rows = buildAuditDiffRows(
    { name: "Acme", isActive: true, website: "https://old.example" },
    { name: "Acme", isActive: false, website: "https://new.example" },
  );
  assert.deepEqual(rows, [
    { field: "isActive", before: "Yes", after: "No" },
    { field: "website", before: "https://old.example", after: "https://new.example" },
  ]);
});

test("buildAuditDiffRows handles create-only and missing snapshots", () => {
  assert.deepEqual(buildAuditDiffRows(null, { name: "TCS", active: true }), [
    { field: "active", before: "—", after: "Yes" },
    { field: "name", before: "—", after: "TCS" },
  ]);
  assert.deepEqual(buildAuditDiffRows(null, null), []);
});

let server;
let TpoSettingsPage;
let AuthContext;
let MemoryRouter;

before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL("../", import.meta.url)),
    configFile: false,
    envDir: false,
    esbuild: { jsx: "automatic" },
    ssr: {
      noExternal: ["react-router-dom", "react-router"],
      resolve: { conditions: ["module", "import", "development"] },
    },
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false },
  });
  ({ default: TpoSettingsPage } = await server.ssrLoadModule("/src/pages/tpo/TpoSettingsPage.jsx"));
  ({ AuthContext } = await server.ssrLoadModule("/src/context/authContextInstance.js"));
  ({ MemoryRouter } = await server.ssrLoadModule("react-router-dom"));
});

after(async () => {
  await server?.close();
});

function renderSettings(url) {
  return renderToStaticMarkup(
    createElement(
      AuthContext.Provider,
      {
        value: {
          user: { id: 1, name: "Farooq Shaikh", email: "tpo@dkte.ac.in", role: "TPO" },
          logout: async () => {},
        },
      },
      createElement(MemoryRouter, { initialEntries: [url] }, createElement(TpoSettingsPage)),
    ),
  );
}

test("settings page renders Profile tab by default and falls back for unknown tabs", () => {
  const defaultHtml = renderSettings("/settings");
  assert.match(defaultHtml, /Personal information/);
  assert.match(defaultHtml, /Farooq Shaikh/);
  assert.match(defaultHtml, /tpo@dkte\.ac\.in/);
  assert.match(defaultHtml, /TPO Administrator/);
  assert.match(defaultHtml, /Planned for future releases/);

  const fallbackHtml = renderSettings("/settings?tab=unknown");
  assert.match(fallbackHtml, /Personal information/);
});

test("settings page renders Security tab with password change fields", () => {
  const html = renderSettings("/settings?tab=security");
  assert.match(html, /Change password/);
  assert.match(html, /Current password/);
  assert.match(html, /New password/);
  assert.match(html, /Confirm new password/);
  assert.match(html, /Update password/);
});

test("settings page renders Audit logs tab with filters and loading state", () => {
  const html = renderSettings("/settings?tab=audit-logs");
  assert.match(html, /Filter by action/);
  assert.match(html, /Filter by entity/);
  assert.match(html, /Rows per page/);
  assert.match(html, /Loading audit logs/);
});
