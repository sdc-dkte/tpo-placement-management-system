import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server;
let panels;
let MemoryRouter;
before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL("../", import.meta.url)),
    configFile: false,
    envDir: false,
    esbuild: { jsx: "automatic" },
    ssr: { noExternal: ["react-router-dom", "react-router"], resolve: { conditions: ["module", "import", "development"] } },
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false },
  });
  panels = await server.ssrLoadModule("/src/pages/tpo/dashboard/DashboardPanels.jsx");
  ({ MemoryRouter } = await server.ssrLoadModule("react-router-dom"));
});
after(async () => { await server?.close(); });

const resource = (data = null, overrides = {}) => ({ data, loading: false, error: "", updatedAt: null, refresh: () => {}, ...overrides });
const render = (panel, props) => renderToStaticMarkup(createElement(MemoryRouter, null, createElement(panels[panel], props)));
const overview = {
  totalStudents: 120, placedStudents: 90, unplacedStudents: 30,
  placementPercentage: 75, averagePackage: 7.5, highestPackage: 18,
  departmentSummaries: [],
};

test("loading and failed requests do not appear as empty data or zero metrics", () => {
  const loading = resource(null, { loading: true });
  assert.match(render("DashboardSummary", { resource: loading }), /Loading placement summary/);
  assert.match(render("RecentCampaigns", { resource: loading }), /Loading recent outreach/);
  const failed = resource(null, { error: "Service unavailable" });
  const summary = render("DashboardSummary", { resource: failed });
  assert.match(summary, /Service unavailable/);
  assert.match(summary, /Try again/);
  assert.doesNotMatch(summary, /Registered students|₹0/);
  const schedule = render("RecruitmentSchedule", { ongoing: failed, upcoming: resource({ data: [], pagination: { total: 0 } }) });
  assert.match(schedule, /Service unavailable/);
  assert.doesNotMatch(schedule, /No ongoing drives/);
  assert.doesNotMatch(render("RecentCampaigns", { resource: failed }), /No email campaigns/);
  const departments = render("DepartmentPerformance", { resource: failed });
  assert.doesNotMatch(departments, /No department data yet/);
  assert.match(departments, /Department data is unavailable\./);
  assert.doesNotMatch(departments, /above/i);
  assert.match(departments, /Try again/);
  const progress = render("PlacementProgress", { resource: failed });
  assert.match(progress, /Placement progress is unavailable\./);
  assert.doesNotMatch(progress, /above/i);
  assert.match(progress, /Try again/);
});

test("real empty responses have recovery links and no invented placement rate or CTC", () => {
  const empty = resource({ ...overview, totalStudents: 0, placedStudents: 0, unplacedStudents: 0, placementPercentage: 0, averagePackage: 0, highestPackage: 0 });
  const summary = render("DashboardSummary", { resource: empty });
  assert.match(summary, /Registered students/);
  assert.doesNotMatch(summary, /₹0\.00/);
  assert.doesNotMatch(summary, /divide-x|divide-y/);
  const progress = render("PlacementProgress", { resource: empty });
  assert.match(progress, /No registered students yet/);
  assert.match(progress, /href="\/students"/);
  assert.doesNotMatch(progress, /0\.0%/);
  assert.match(render("RecentCampaigns", { resource: resource([]) }), /No email campaigns yet/);
});

test("failed refreshes keep previous figures and clearly identify stale data", () => {
  const stale = resource(overview, { error: "Refresh failed", updatedAt: new Date("2026-12-21T04:30:00Z") });
  const summary = render("DashboardSummary", { resource: stale });
  assert.match(summary, /Showing data from/);
  assert.match(summary, /75\.0%/);
  assert.match(summary, /₹7\.50 LPA/);
  assert.match(render("PlacementProgress", { resource: stale }), /Showing the last loaded placement data/);
});

test("drive previews use server totals and link directly to the correct drive", () => {
  const ongoing = resource({ data: [{ id: 27, companyName: "Example recruiter", title: "Graduate engineer", status: "ONGOING", driveDate: null, packageLPA: 8 }], pagination: { total: 42 } });
  const html = render("RecruitmentSchedule", { ongoing, upcoming: resource({ data: [], pagination: { total: 13 } }) });
  assert.match(html, /Showing 1 of 42 ongoing drives/);
  assert.match(html, /href="\/drives\/27"/);
  assert.match(html, /Schedule TBD/);
  assert.match(html, /₹8\.00 LPA/);
  assert.match(html, />13</);
  const single = resource({ data: [{ id: 28, companyName: "Single Corp", title: "SDE", status: "ONGOING", driveDate: null, packageLPA: 10 }], pagination: { total: 1 } });
  const singleHtml = render("RecruitmentSchedule", { ongoing: single, upcoming: resource({ data: [], pagination: { total: 0 } }) });
  assert.match(singleHtml, /Showing 1 of 1 ongoing drive</);
});

test("departments rank by placement rate and departments without students show no rate", () => {
  const departments = [
    { departmentId: 1, departmentCode: "ME", departmentName: "Mechanical", totalStudents: 20, placedStudents: 5, placementPercentage: 25 },
    { departmentId: 2, departmentCode: "CSE", departmentName: "Computer Science", totalStudents: 20, placedStudents: 15, placementPercentage: 75 },
    { departmentId: 3, departmentCode: "CE", departmentName: "Civil", totalStudents: 0, placedStudents: 0, placementPercentage: 0 },
  ];
  const html = render("DepartmentPerformance", { resource: resource({ ...overview, departmentSummaries: departments }) });
  assert.ok(html.indexOf("Computer Science") < html.indexOf("Mechanical"));
  assert.match(html, /75\.0%/);
  assert.doesNotMatch(html, />0\.0%</);
  assert.equal(departments[0].departmentCode, "ME");
});

test("workspace actions use supported creation and report routes", () => {
  const html = render("DashboardWorkspaces", {});
  for (const path of ["/drives", "/students", "/companies", "/analytics", "/drives?create=1", "/companies?create=1", "/analytics?tab=reports"]) {
    assert.ok(html.includes(`href="${path}"`), path);
  }
  assert.match(html, /href="\/students"[^>]*>.*?<svg[^>]*lucide-chevron-right/s);
});

test("outreach shows partial failures and opens its associated drive", () => {
  const html = render("RecentCampaigns", { resource: resource([{ id: 6, driveId: 27, subject: "Assessment invitation", status: "COMPLETED_WITH_FAILURES", recipientCount: 60, sentCount: 58, failedCount: 2, createdAt: "2026-12-20T10:00:00Z" }]) });
  assert.match(html, /COMPLETED WITH FAILURES/);
  assert.match(html, /2 failed/);
  assert.match(html, /20 Dec 2026/);
  assert.match(html, /href="\/drives\/27"/);
});
