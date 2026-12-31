import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server;
let TpoLayout;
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
  ({ default: TpoLayout } = await server.ssrLoadModule("/src/pages/tpo/TpoLayout.jsx"));
  ({ AuthContext } = await server.ssrLoadModule("/src/context/authContextInstance.js"));
  ({ MemoryRouter } = await server.ssrLoadModule("react-router-dom"));
});

after(async () => {
  delete globalThis.window;
  await server?.close();
});

function renderSidebar(collapsedValue, user = { name: "Farooq Shaikh", email: "tpo@dkte.ac.in" }) {
  if (collapsedValue === undefined) {
    delete globalThis.window;
  } else {
    globalThis.window = {
      localStorage: {
        getItem: (key) => (key === "tpo.sidebar.collapsed" ? collapsedValue : null),
      },
    };
  }
  return renderToStaticMarkup(
    createElement(
      AuthContext.Provider,
      { value: { user, logout: async () => {} } },
      createElement(MemoryRouter, { initialEntries: ["/dashboard"] }, createElement(TpoLayout)),
    ),
  );
}

test("expanded sidebar shows brand labels, nav labels, account details, and collapse button", () => {
  const html = renderSidebar("false");
  assert.doesNotMatch(html, /tpo-sidebar-collapsed/);
  assert.match(html, /aria-label="Collapse sidebar"/);
  assert.match(html, /aria-expanded="true"/);
  assert.match(html, /Placement console/);
  assert.match(html, /Workspace/);
  assert.match(html, /Recruitment drives/);
  assert.match(html, /Farooq Shaikh/);
  assert.match(html, /Sign out/);
});

test("collapsed sidebar renders narrow icon-only rail with logos and accessible labels", () => {
  const html = renderSidebar("true");
  assert.match(html, /tpo-sidebar-collapsed/);
  assert.match(html, /aria-label="Expand sidebar"/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /alt="DKTE"/);
  assert.match(html, /aria-label="Overview"/);
  assert.match(html, /aria-label="Recruitment drives"/);
  assert.match(html, /aria-label="Company directory"/);
  assert.match(html, /aria-label="Student directory"/);
  assert.match(html, /aria-label="Analytics &amp; reports"/);
  assert.match(html, /aria-label="Settings"/);
  assert.match(html, /aria-label="Sign out"/);
  assert.match(html, /title="Farooq Shaikh \(tpo@dkte\.ac\.in\)"/);
  assert.match(html, />FS</);
  assert.doesNotMatch(html, /Workspace/);
  assert.doesNotMatch(html, /Training &amp; Placement Cell/);
  assert.doesNotMatch(html, />Overview</);
  assert.doesNotMatch(html, />Recruitment drives</);
  assert.doesNotMatch(html, />Farooq Shaikh</);
  assert.doesNotMatch(html, /<span>Sign out<\/span>/);
});

test("whitespace-only user name falls back to TP initials", () => {
  const html = renderSidebar("true", { name: "   ", email: "tpo@dkte.ac.in" });
  assert.match(html, />TP</);
});
