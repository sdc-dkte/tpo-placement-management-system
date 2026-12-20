
// Run with: node --test backend/tests/selection.controller.test.js
// Node 18+
//
// These are MOCK-BASED unit tests: prismaClient is replaced by an in-memory stand-in
// (tests/helpers/inMemoryPrisma.js).
// They exercise the real routers, auth/role middleware and controllers, but NOT PostgreSQL.

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

process.env.JWT_SECRET = "test-secret";

const jwt = require("jsonwebtoken");
const { createInMemoryPrisma } = require("./helpers/inMemoryPrisma");

const srcDir = path.join(__dirname, "../src");
const prismaPath = require.resolve(path.join(srcDir, "prismaClient"));

const prismaRef = {};

require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: prismaRef,
};

// Spy on the real eligibility rule engine.
const eligibilityService = require(path.join(srcDir, "services/eligibility.service"));

const eligibilityCalls = [];
const realEvaluateStudentEligibility =
  eligibilityService.evaluateStudentEligibility;

eligibilityService.evaluateStudentEligibility = (...args) => {
  const result = realEvaluateStudentEligibility(...args);
  eligibilityCalls.push({ args, result });
  return result;
};

const selectionRouter = require(path.join(srcDir, "routes/selection.routes"));
const studentRouter = require(path.join(srcDir, "routes/student.routes"));

const mounts = [
  ["/api/v1/selections", selectionRouter],
  ["/api/v1/students", studentRouter],
];

// ------------------------------------------------------------------
// Seed data
// ------------------------------------------------------------------

const day = 24 * 60 * 60 * 1000;

const makeSeed = () => ({
  user: [
    {
      id: 1,
      name: "TPO",
      email: "tpo@x.edu",
      role: "TPO",
      isActive: true,
    },
    ...[1, 2, 3, 4, 5, 6].map(n => ({
      id: 10 + n,
      name: `Student ${n}`,
      email: `s${n}@x.edu`,
      role: "STUDENT",
      isActive: true,
    })),
    ...[7, 8, 9, 10].map(n => ({
      id: 10 + n,
      name: `Preview Student ${n}`,
      email: `preview${n}@x.edu`,
      role: "STUDENT",
      isActive: true,
    })),
  ],

  department: [
    { id: 1, name: "Computer", code: "CS" },
    { id: 2, name: "Mechanical", code: "ME" },
  ],

  student: [
    {
      id: 1,
      userId: 11,
      PRN: "PRN001",
      departmentId: 1,
      graduationYear: 2026,
      academicPathway: "HSC",
      CGPA: 8.5,
      tenthPercentage: 85,
      twelfthPercentage: 80,
      diplomaPercentage: null,
      activeBacklogs: 0,
    },
    {
      id: 2,
      userId: 12,
      PRN: "PRN002",
      departmentId: 1,
      graduationYear: 2026,
      academicPathway: "HSC",
      CGPA: 6.0,
      tenthPercentage: 85,
      twelfthPercentage: 80,
      diplomaPercentage: null,
      activeBacklogs: 0,
    },
    {
      id: 3,
      userId: 13,
      PRN: "PRN003",
      departmentId: 1,
      graduationYear: 2025,
      academicPathway: "DIPLOMA",
      CGPA: 9.0,
      tenthPercentage: 90,
      twelfthPercentage: null,
      diplomaPercentage: 75,
      activeBacklogs: 0,
    },
    {
      id: 4,
      userId: 14,
      PRN: "PRN004",
      departmentId: 2,
      graduationYear: 2026,
      academicPathway: "HSC",
      CGPA: 9.0,
      tenthPercentage: 90,
      twelfthPercentage: 90,
      diplomaPercentage: null,
      activeBacklogs: 0,
    },
    {
      id: 5,
      userId: 15,
      PRN: "PRN005",
      departmentId: 1,
      graduationYear: 2026,
      academicPathway: "HSC",
      CGPA: 8.0,
      tenthPercentage: 70,
      twelfthPercentage: 70,
      diplomaPercentage: null,
      activeBacklogs: 2,
    },
    {
      id: 6,
      userId: 16,
      PRN: "PRN006",
      departmentId: 1,
      graduationYear: 2026,
      academicPathway: "HSC",
      CGPA: 7.5,
      tenthPercentage: 70,
      twelfthPercentage: 70,
      diplomaPercentage: null,
      activeBacklogs: 0,
    },

    // Preview-only fixtures. These use the API's valid PRN format.
    {
      id: 7,
      userId: 17,
      PRN: "24UCS001",
      departmentId: 1,
      graduationYear: 2026,
      academicPathway: "HSC",
      CGPA: 8.5,
      tenthPercentage: 85,
      twelfthPercentage: 80,
      diplomaPercentage: null,
      activeBacklogs: 0,
    },
    {
      id: 8,
      userId: 18,
      PRN: "24UCS002",
      departmentId: 1,
      graduationYear: 2026,
      academicPathway: "HSC",
      CGPA: 6.0,
      tenthPercentage: 85,
      twelfthPercentage: 80,
      diplomaPercentage: null,
      activeBacklogs: 0,
    },
    {
      id: 9,
      userId: 19,
      PRN: "24UCS003",
      departmentId: 1,
      graduationYear: 2026,
      academicPathway: "HSC",
      CGPA: 8.0,
      tenthPercentage: 85,
      twelfthPercentage: 80,
      diplomaPercentage: null,
      activeBacklogs: 0,
    },
    {
      id: 10,
      userId: 20,
      PRN: "24UCS004",
      departmentId: 1,
      graduationYear: 2026,
      academicPathway: "HSC",
      CGPA: 8.0,
      tenthPercentage: 85,
      twelfthPercentage: 80,
      diplomaPercentage: null,
      activeBacklogs: 0,
    },
  ],

  company: [
    { id: 1, name: "Acme", website: "acme.com", isActive: true },
    { id: 2, name: "Dormant", website: null, isActive: false },
    { id: 3, name: "Beta", website: "beta.com", isActive: true },
  ],

  jobRole: [
    { id: 1, title: "SDE", companyId: 1, description: "Build", domain: "IT" },
    { id: 2, title: "Dormant role", companyId: 2 },
    { id: 3, title: "Analyst", companyId: 3, description: "Analyse", domain: "Data" },
  ],

  placementDrive: [
    {
      id: 1,
      title: "Acme SDE",
      status: "UPCOMING",
      companyId: 1,
      jobRoleId: 1,
      packageLPA: 10,
      driveDate: new Date(Date.now() + day),
    },
    {
      id: 2,
      title: "Beta Analyst",
      status: "ONGOING",
      companyId: 3,
      jobRoleId: 3,
      packageLPA: 8,
      driveDate: null,
    },
    {
      id: 3,
      title: "Cancelled drive",
      status: "CANCELLED",
      companyId: 1,
      jobRoleId: 1,
      packageLPA: 5,
    },
    {
      id: 4,
      title: "Completed drive",
      status: "COMPLETED",
      companyId: 1,
      jobRoleId: 1,
      packageLPA: 6,
    },
    {
      id: 5,
      title: "Dormant company drive",
      status: "UPCOMING",
      companyId: 2,
      jobRoleId: 2,
      packageLPA: 5,
    },
    {
      id: 6,
      title: "Role of another company",
      status: "UPCOMING",
      companyId: 3,
      jobRoleId: 1,
      packageLPA: 5,
    },
    {
      id: 7,
      title: "No criteria",
      status: "UPCOMING",
      companyId: 1,
      jobRoleId: 1,
      packageLPA: 5,
    },
  ],

  eligibilityCriteria: [
    {
      driveId: 1,
      minimumCGPA: 7,
      minimumTenth: 60,
      minimumTwelfth: 60,
      minimumDiplomaPercentage: 60,
      maximumBacklogs: 0,
      allowPreviousPlacement: false,
    },
    ...[2, 3, 4, 5, 6].map(driveId => ({
      driveId,
      minimumCGPA: 0,
      minimumTenth: 0,
      minimumTwelfth: null,
      minimumDiplomaPercentage: null,
      maximumBacklogs: 9,
      allowPreviousPlacement: true,
    })),
  ],

  eligibleBranches: [],
  eligibleYears: [],
  driveEligibilityException: [],
  studentSelection: [],

});

let db;

const transactionReads = [];
const txHooks = {};

test.beforeEach(() => {
  eligibilityCalls.length = 0;
  transactionReads.length = 0;

  for (const key of Object.keys(txHooks)) {
    delete txHooks[key];
  }

  const client = createInMemoryPrisma(makeSeed());

  for (const key of Object.keys(prismaRef)) {
    delete prismaRef[key];
  }

  Object.assign(prismaRef, client);

  db = client.__db;

  prismaRef.$transaction = callback =>
    client.$transaction(tx => {
      const record = model => ({
        ...tx[model],

        findUnique: args => {
          transactionReads.push({ model, args });

          if (txHooks[model]) {
            txHooks[model]();
          }

          return tx[model].findUnique(args);
        },
      });

      return callback({
        ...tx,
        student: record("student"),
        placementDrive: record("placementDrive"),
      });
    });
});

// ------------------------------------------------------------------
// Request dispatcher
// ------------------------------------------------------------------

const tokenFor = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET);

const TPO = tokenFor(1, "TPO");

const studentToken = n =>
  tokenFor(10 + n, "STUDENT");

const toRegex = pattern =>
  new RegExp("^" + pattern.replace(/:[^/]+/g, "([^/]+)") + "/?$");

function findLayers(method, url) {
  const found = [];

  for (const [prefix, router] of mounts) {
    router.stack.forEach((layer, position) => {
      if (!layer.route || !layer.route.methods[method.toLowerCase()]) {
        return;
      }

      const full =
        prefix + (layer.route.path === "/" ? "" : layer.route.path);

      if (toRegex(full).test(url)) {
        found.push({ layer, full, router, position });
      }
    });
  }

  return found;
}

async function request(method, url, { token, body, query = {} } = {}) {
  const [match] = findLayers(method, url);

  if (!match) {
    return { status: 404, body: { noRoute: true } };
  }

  const values = url.match(toRegex(match.full)).slice(1);

  const params = Object.fromEntries(
    [...match.full.matchAll(/:([^/]+)/g)].map((m, i) => [
      m[1],
      values[i],
    ])
  );

  const req = {
    method,
    params,
    query,
    body,
    headers: token
      ? { authorization: `Bearer ${token}` }
      : {},
  };

  return new Promise(resolve => {
    const res = {
      code: 200,

      status(code) {
        this.code = code;
        return this;
      },

      json(payload) {
        resolve({
          status: this.code,
          body: payload,
        });

        return this;
      },
    };

    const routerMiddleware = match.router.stack
      .slice(0, match.position)
      .filter(layer => !layer.route)
      .map(layer => layer.handle);

    const handlers = [
      ...routerMiddleware,
      ...match.layer.route.stack.map(entry => entry.handle),
    ];

    let index = 0;

    const next = err => {
      if (err) {
        return resolve({
          status: 500,
          body: { error: String(err) },
        });
      }

      const handler = handlers[index++];

      if (!handler) {
        return;
      }

      Promise.resolve(handler(req, res, next)).catch(e =>
        resolve({
          status: 500,
          body: { thrown: String(e) },
        })
      );
    };

    next();
  });
}

const createSelection = (body, token = TPO) =>
  request("POST", "/api/v1/selections", {
    token,
    body: { packageLPA: 10, ...body },
  });

const createSelectionRaw = (body, token = TPO) =>
  request("POST", "/api/v1/selections", { token, body });

const createBulkSelections = (body, token = TPO) =>
  request("POST", "/api/v1/selections/bulk", { token, body });

const previewSelections = (body, token = TPO) =>
  request("POST", "/api/v1/selections/preview", { token, body });
const seedSelection = (
  studentId,
  driveId,
  status = "SELECTED",
  packageLPA = 10,
  offsetSeconds = 0
) => {
  const row = {
    id: ++db.sequences.studentSelection,
    studentId,
    driveId,
    status,
    packageLPA,
    isVoided: false,
    version: 1,
    selectedAt: new Date(Date.now() + offsetSeconds * 1000),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  db.tables.studentSelection.push(row);

  return row;
};

const quietly = async fn => {
  const original = console.error;

  console.error = () => { };

  try {
    return await fn();
  } finally {
    console.error = original;
  }
};

// ------------------------------------------------------------------
// 15. Route registration
// ------------------------------------------------------------------

test("route registration: all V1 selection endpoints exist exactly once with the right roles", () => {
  const expected = [
    ["POST", "/api/v1/selections", "TPO"],
    ["POST", "/api/v1/selections/preview", "TPO"],
    ["GET", "/api/v1/selections", "TPO"],
    ["GET", "/api/v1/selections/1", "TPO"],
    ["PATCH", "/api/v1/selections/1/status", "TPO"],
    ["GET", "/api/v1/students/me/selection", "STUDENT"],
  ];

  for (const [method, url] of expected) {
    assert.equal(
      findLayers(method, url).length,
      1,
      `${method} ${url} must be registered exactly once`
    );
  }
});

test("route registration: GET /students/me/selection is not swallowed by GET /students/:studentId", () => {
  const [match] = findLayers(
    "GET",
    "/api/v1/students/me/selection"
  );

  assert.equal(
    match.full,
    "/api/v1/students/me/selection"
  );
});

test("route registration: existing student APIs are untouched", () => {
  const registeredCount = (method, fullPath) =>
    mounts
      .flatMap(([prefix, router]) =>
        router.stack
          .filter(
            layer =>
              layer.route &&
              layer.route.methods[method.toLowerCase()]
          )
          .map(
            layer =>
              prefix +
              (layer.route.path === "/" ? "" : layer.route.path)
          )
      )
      .filter(full => full === fullPath).length;

  for (const fullPath of [
    "/api/v1/students",
    "/api/v1/students/:studentId",
    "/api/v1/students/me",
    "/api/v1/students/me/drives",
    "/api/v1/students/me/placements",
    "/api/v1/students/me/selection",
  ]) {
    assert.equal(
      registeredCount("GET", fullPath),
      1,
      `GET ${fullPath} must be registered exactly once`
    );
  }

  for (const [method, fullPath] of [
    ["POST", "/api/v1/students"],
    ["PATCH", "/api/v1/students/:studentId"],
    ["PATCH", "/api/v1/students/:id/status"],
  ]) {
    assert.equal(
      registeredCount(method, fullPath),
      1,
      `${method} ${fullPath} must be registered exactly once`
    );
  }
});

test("route registration: selection and student routers expose no participation endpoints", () => {
  for (const method of ["GET", "POST", "PATCH"]) {
    for (const url of [
      "/api/v1/drives/1/participations",
      "/api/v1/participations/1",
      "/api/v1/participations/1/history",
      "/api/v1/participations/1/status",
    ]) {
      assert.equal(
        findLayers(method, url).length,
        0,
        `${method} ${url} must not be registered`
      );
    }
  }
});

test("selection APIs do not depend on participation records or recruitment-stage statuses", () => {
  for (const file of [
    "controllers/selection.controller.js",
    "routes/selection.routes.js",
  ]) {
    const code = fs
      .readFileSync(path.join(srcDir, file), "utf8")
      .split("\n")
      .filter(line => !line.trim().startsWith("//"))
      .join("\n");

    assert.doesNotMatch(
      code,
      /participation|placementStatusHistory|SHORTLISTED|INTERVIEW_SCHEDULED|processStatus/i,
      `${file} must not reference participations or recruitment stages`
    );
  }
});

test("app registers the central API router and selection routes exactly once", () => {
  const app = fs.readFileSync(
    path.join(srcDir, "app.js"),
    "utf8"
  );

  const routes = fs.readFileSync(
    path.join(srcDir, "routes/index.js"),
    "utf8"
  );

  assert.equal(
    (app.match(/^\s*const apiRoutes = require\("\.\/routes"\);?\s*$/gm) || []).length,
    1
  );

  assert.equal(
    (app.match(/^\s*app\.use\("\/api\/v1",\s*apiRoutes\);?\s*$/gm) || []).length,
    1
  );

  assert.equal(
    (routes.match(/^\s*const selectionRoutes = require\("\.\/selection\.routes"\);?\s*$/gm) || []).length,
    1
  );

  assert.equal(
    (routes.match(/^\s*router\.use\("\/selections",\s*selectionRoutes\);?\s*$/gm) || []).length,
    1
  );

  assert.equal(
    (routes.match(/^\s*const studentRoutes = require\("\.\/student\.routes"\);?\s*$/gm) || []).length,
    1
  );

  assert.equal(
    (routes.match(/^\s*router\.use\("\/students",\s*studentRoutes\);?\s*$/gm) || []).length,
    1
  );
});

test("excluded Prisma models are still declared in the schema", t => {
  const candidates = [
    path.join(__dirname, "../prisma/schema.prisma"),
    path.join(__dirname, "../../prisma/schema.prisma"),
  ];

  const schemaPath = candidates.find(fs.existsSync);

  if (!schemaPath) {
    return t.skip("schema.prisma not found relative to this test");
  }

  const schema = fs.readFileSync(schemaPath, "utf8");

  assert.match(schema, /model DriveParticipation \{/);
  assert.match(schema, /model PlacementStatusHistory \{/);
});

test("selection controller imports createOfficialSelection from selection.service", () => {
  const service = require(
    path.join(srcDir, "services/selection.service")
  );

  const source = fs.readFileSync(
    path.join(srcDir, "controllers/selection.controller.js"),
    "utf8"
  );

  assert.match(
    source,
    /const \{ createOfficialSelection \} = require\("\.\.\/services\/selection\.service"\)/
  );

  assert.equal(
    typeof service.createOfficialSelection,
    "function"
  );
});

// ------------------------------------------------------------------
// Authorization
// ------------------------------------------------------------------

test("authorization: no token -> 401 on every selection endpoint", async () => {
  const endpoints = [
    ["POST", "/api/v1/selections"],
    ["POST", "/api/v1/selections/preview"],
    ["GET", "/api/v1/selections"],
    ["GET", "/api/v1/selections/1"],
    ["PATCH", "/api/v1/selections/1/status"],
    ["GET", "/api/v1/students/me/selection"],
  ];

  for (const [method, url] of endpoints) {
    assert.equal(
      (await request(method, url, { body: {} })).status,
      401,
      `${method} ${url}`
    );
  }
});

test("authorization: STUDENT token gets 403 on TPO-only selection endpoints", async () => {
  const token = studentToken(1);

  const endpoints = [
    ["POST", "/api/v1/selections"],
    ["POST", "/api/v1/selections/preview"],
    ["GET", "/api/v1/selections"],
    ["GET", "/api/v1/selections/1"],
    ["PATCH", "/api/v1/selections/1/status"],
  ];

  for (const [method, url] of endpoints) {
    assert.equal(
      (
        await request(method, url, {
          token,
          body: {
            studentId: 1,
            driveId: 1,
            status: "OFFER_ACCEPTED",
            packageLPA: 10,
            prns: ["24UCS001"],
          },
        })
      ).status,
      403,
      `${method} ${url}`
    );
  }

  assert.equal(db.tables.studentSelection.length, 0);
});

test("authorization: TPO token gets 403 on GET /students/me/selection", async () => {
  assert.equal(
    (
      await request("GET", "/api/v1/students/me/selection", {
        token: TPO,
      })
    ).status,
    403
  );
});

// ------------------------------------------------------------------
// 1, 2. Direct creation
// ------------------------------------------------------------------

test("creates a selection directly without participation or history records", async () => {
  const res = await createSelection({
    studentId: 1,
    driveId: 1,
    packageLPA: 12.5,
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);
  assert.equal(
    res.body.message,
    "Student selection recorded successfully"
  );

  assert.deepEqual(
    {
      studentId: res.body.data.studentId,
      driveId: res.body.data.driveId,
      status: res.body.data.status,
      packageLPA: res.body.data.packageLPA,
    },
    {
      studentId: 1,
      driveId: 1,
      status: "SELECTED",
      packageLPA: 12.5,
    }
  );

  assert.equal(db.tables.studentSelection.length, 1);
  assert.equal(db.tables.driveParticipation, undefined);
  assert.equal(db.tables.placementStatusHistory, undefined);
});

test("packageLPA is required and the drive package is not used as fallback", async () => {
  for (const body of [
    { studentId: 1, driveId: 1 },
    { studentId: 1, driveId: 1, packageLPA: undefined },
    { studentId: 1, driveId: 1, packageLPA: null },
  ]) {
    const res = await createSelectionRaw(body);

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
    assert.equal(res.body.error.details[0].field, "packageLPA");
  }

  assert.equal(db.tables.studentSelection.length, 0);
  assert.equal(eligibilityCalls.length, 0);
});

test("completed or ongoing drive is valid; cancelled drive is not", async () => {
  assert.equal(
    (await createSelection({ studentId: 1, driveId: 4 })).status,
    201
  );

  assert.equal(
    (await createSelection({ studentId: 4, driveId: 2 })).status,
    201
  );

  const cancelled = await createSelection({
    studentId: 6,
    driveId: 3,
  });

  assert.equal(cancelled.status, 422);
  assert.equal(cancelled.body.error.code, "DRIVE_CLOSED");
});

// ------------------------------------------------------------------
// 5, 6. Missing student/drive and inactive student
// ------------------------------------------------------------------

test("missing student and missing drive return 404", async () => {
  const noStudent = await createSelection({
    studentId: 999,
    driveId: 1,
  });

  const noDrive = await createSelection({
    studentId: 1,
    driveId: 999,
  });

  assert.equal(noStudent.status, 404);
  assert.equal(noStudent.body.error.code, "STUDENT_NOT_FOUND");

  assert.equal(noDrive.status, 404);
  assert.equal(noDrive.body.error.code, "DRIVE_NOT_FOUND");
});

test("inactive student is rejected; reactivated student can be selected", async () => {
  db.tables.user.find(u => u.id === 11).isActive = false;

  const res = await createSelection({
    studentId: 1,
    driveId: 1,
  });

  assert.equal(res.status, 422);
  assert.equal(res.body.error.code, "STUDENT_INACTIVE");
  assert.equal(db.tables.studentSelection.length, 0);

  db.tables.user.find(u => u.id === 11).isActive = true;

  assert.equal(
    (await createSelection({ studentId: 1, driveId: 1 })).status,
    201
  );
});

test("student deactivated before transaction read is rejected", async () => {
  txHooks.student = () => {
    db.tables.user.find(u => u.id === 11).isActive = false;
    delete txHooks.student;
  };

  const res = await createSelection({
    studentId: 1,
    driveId: 1,
  });

  assert.equal(res.status, 422);
  assert.equal(res.body.error.code, "STUDENT_INACTIVE");
  assert.equal(db.tables.studentSelection.length, 0);
  assert.equal(eligibilityCalls.length, 0);
});

test("inactive student does not block other active students", async () => {
  db.tables.user.find(u => u.id === 11).isActive = false;

  assert.equal(
    (await createSelection({ studentId: 3, driveId: 2 })).status,
    201
  );
});

test("inactive company and mismatched job role are rejected", async () => {
  assert.equal(
    (await createSelection({ studentId: 1, driveId: 5 })).body.error.code,
    "COMPANY_INACTIVE"
  );

  assert.equal(
    (await createSelection({ studentId: 1, driveId: 6 })).body.error.code,
    "JOB_ROLE_COMPANY_MISMATCH"
  );
});

// ------------------------------------------------------------------
// 7. Eligibility
// ------------------------------------------------------------------

test("ineligible student returns NOT_ELIGIBLE with reasons", async () => {
  const res = await createSelection({
    studentId: 2,
    driveId: 1,
  });

  assert.equal(res.status, 422);
  assert.equal(res.body.error.code, "NOT_ELIGIBLE");

  assert.ok(
    res.body.error.details.some(d =>
      /CGPA .* below the required minimum of 7/.test(d.message)
    )
  );

  assert.equal(db.tables.studentSelection.length, 0);
});

test("active TPO-approved exception allows an otherwise ineligible individual selection", async () => {
  db.tables.driveEligibilityException.push({
    id: 1,
    studentId: 2,
    driveId: 1,
    isActive: true,
  });

  const res = await createSelection({
    studentId: 2,
    driveId: 1,
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.success, true);

  assert.equal(db.tables.studentSelection.length, 1);
  assert.equal(db.tables.studentSelection[0].studentId, 2);
  assert.equal(db.tables.studentSelection[0].driveId, 1);

  assert.equal(eligibilityCalls.length, 1);
  assert.equal(eligibilityCalls[0].args[4], true);
});

test("bulk selection allows an otherwise ineligible student with an active TPO-approved exception", async () => {
  db.tables.driveEligibilityException.push({
    id: 1,
    studentId: 8,
    driveId: 1,
    isActive: true,
  });

  const res = await createBulkSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["24UCS002"],
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);

  assert.equal(res.body.data.total, 1);
  assert.equal(res.body.data.successful, 1);
  assert.equal(res.body.data.failed, 0);

  assert.equal(res.body.data.results[0].prn, "24UCS002");
  assert.equal(res.body.data.results[0].status, "SUCCESS");

  assert.equal(db.tables.studentSelection.length, 1);
  assert.equal(db.tables.studentSelection[0].studentId, 8);
  assert.equal(db.tables.studentSelection[0].driveId, 1);

  assert.equal(eligibilityCalls.length, 1);
  assert.equal(eligibilityCalls[0].args[4], true);
});


test("eligibility is recalculated from current student data", async () => {
  assert.equal(
    (await createSelection({ studentId: 2, driveId: 1 })).status,
    422
  );

  db.tables.student.find(s => s.id === 2).CGPA = 9;

  assert.equal(
    (await createSelection({ studentId: 2, driveId: 1 })).status,
    201
  );

  db.tables.student.find(s => s.id === 6).activeBacklogs = 3;

  assert.equal(
    (await createSelection({ studentId: 6, driveId: 1 })).body.error.code,
    "NOT_ELIGIBLE"
  );
});

test("backlog, department and no-criteria eligibility rules work", async () => {
  const backlog = await createSelection({
    studentId: 5,
    driveId: 1,
  });

  assert.ok(
    backlog.body.error.details.some(d =>
      /Active backlogs \(2\) exceed the maximum allowed \(0\)/.test(d.message)
    )
  );

  db.tables.eligibleBranches.push({
    driveId: 2,
    departmentId: 1,
  });

  const department = await createSelection({
    studentId: 4,
    driveId: 2,
  });

  assert.ok(
    department.body.error.details.some(d =>
      /department is not eligible/.test(d.message)
    )
  );

  assert.equal(
    (await createSelection({ studentId: 1, driveId: 7 })).status,
    201
  );
});

// ------------------------------------------------------------------
// Eligibility call contract
// ------------------------------------------------------------------

test("evaluateStudentEligibility receives five arguments and its result is used", async () => {
  db.tables.eligibleBranches.push(
    { driveId: 1, departmentId: 1 },
    { driveId: 1, departmentId: 2 }
  );

  db.tables.eligibleYears.push({
    driveId: 1,
    graduationYear: 2026,
  });

  const res = await createSelection({
    studentId: 1,
    driveId: 1,
  });

  assert.equal(res.status, 201);
  assert.equal(eligibilityCalls.length, 1);

  const { args, result } = eligibilityCalls[0];

  assert.equal(args.length, 5);

  const [
    student,
    criteria,
    branchIds,
    years,
    isExceptionApproved,
  ] = args;

  assert.equal(isExceptionApproved, false);

  for (const field of [
    "id",
    "departmentId",
    "graduationYear",
    "academicPathway",
    "CGPA",
    "tenthPercentage",
    "twelfthPercentage",
    "diplomaPercentage",
    "activeBacklogs",
    "selection",
  ]) {
    assert.ok(field in student, `student.${field} must be passed`);
  }

  assert.equal(student.id, 1);
  assert.equal(student.selection, null);

  for (const field of [
    "minimumCGPA",
    "minimumTenth",
    "minimumTwelfth",
    "minimumDiplomaPercentage",
    "maximumBacklogs",
    "allowPreviousPlacement",
  ]) {
    assert.ok(field in criteria, `criteria.${field}`);
  }

  assert.deepEqual([...branchIds].sort(), [1, 2]);
  assert.deepEqual(years, [2026]);

  assert.ok(branchIds.every(Number.isInteger));
  assert.ok(years.every(Number.isInteger));

  assert.equal(typeof result.isEligible, "boolean");
  assert.ok(Array.isArray(result.reasons));
  assert.equal(result.isEligible, true);
});

test("eligibility inputs are read inside the transaction", async () => {
  const res = await createSelection({
    studentId: 1,
    driveId: 1,
  });

  assert.equal(res.status, 201);

  const studentRead = transactionReads.find(
    read => read.model === "student"
  );

  const driveRead = transactionReads.find(
    read => read.model === "placementDrive"
  );

  assert.ok(studentRead && driveRead);

  assert.deepEqual(studentRead.args.include.selections, {
    where: { isVoided: false },
  });

  assert.deepEqual(studentRead.args.include.user, {
    select: { isActive: true },
  });

  assert.equal(studentRead.args.select, undefined);

  assert.deepEqual(driveRead.args.include, {
    company: {
      select: {
        id: true,
        isActive: true,
      },
    },
    jobRole: {
      select: {
        id: true,
        companyId: true,
      },
    },
    eligibilityCriteria: true,
    eligibleBranches: true,
    eligibleYears: true,
  });
});

test("ineligible rule-engine result is returned with exactly its reasons", async () => {
  const res = await createSelection({
    studentId: 2,
    driveId: 1,
  });

  assert.equal(res.status, 422);
  assert.equal(eligibilityCalls.length, 1);
  assert.equal(eligibilityCalls[0].result.isEligible, false);

  assert.deepEqual(
    res.body.error.details.map(d => d.message),
    eligibilityCalls[0].result.reasons
  );

  assert.ok(
    res.body.error.details.every(d => d.field === "eligibility")
  );
});

test("drive without EligibilityCriteria passes null to the rule engine", async () => {
  const res = await createSelection({
    studentId: 1,
    driveId: 7,
  });

  assert.equal(res.status, 201);
  assert.equal(eligibilityCalls[0].args[1], null);
});

test("rule engine is not called when an earlier check fails", async () => {
  await createSelection({
    studentId: 1,
    driveId: 1,
    packageLPA: true,
  });

  await createSelection({
    studentId: 999,
    driveId: 1,
  });

  await createSelection({
    studentId: 1,
    driveId: 999,
  });

  db.tables.user.find(u => u.id === 11).isActive = false;

  await createSelection({
    studentId: 1,
    driveId: 1,
  });

  db.tables.user.find(u => u.id === 11).isActive = true;

  seedSelection(1, 1);

  await createSelection({
    studentId: 1,
    driveId: 1,
  });

  assert.equal(eligibilityCalls.length, 0);
});

// ------------------------------------------------------------------
// 8. packageLPA validation
// ------------------------------------------------------------------

const invalidPackages = [
  ["true", true],
  ["false", false],
  ["null", null],
  ["empty string", ""],
  ["blank string", "   "],
  ["text", "abc"],
  ["12abc", "12abc"],
  ["1e3", "1e3"],
  ["0x10", "0x10"],
  ["-5 string", "-5"],
  ["object", {}],
  ["array", []],
  ["array [10]", [10]],
  ["NaN", NaN],
  ["Infinity", Infinity],
  ["-Infinity", -Infinity],
  ["1e999", Number("1e999")],
  ["zero", 0],
  ["zero string", "0"],
  ["negative", -1],
];

for (const [label, value] of invalidPackages) {
  test(`invalid packageLPA ${label} -> 400`, async () => {
    const res = await createSelection({
      studentId: 1,
      driveId: 1,
      packageLPA: value,
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, "VALIDATION_ERROR");
    assert.equal(res.body.error.details[0].field, "packageLPA");
    assert.equal(db.tables.studentSelection.length, 0);
  });
}

for (const [input, stored] of [
  [12, 12],
  [12.5, 12.5],
  [0.01, 0.01],
  ["12.5", 12.5],
  [" 9.75 ", 9.75],
]) {
  test(`valid packageLPA ${JSON.stringify(input)} is stored as ${stored}`, async () => {
    const res = await createSelection({
      studentId: 1,
      driveId: 1,
      packageLPA: input,
    });

    assert.equal(res.status, 201);
    assert.equal(typeof db.tables.studentSelection[0].packageLPA, "number");
    assert.equal(db.tables.studentSelection[0].packageLPA, stored);
  });
}

test("malformed ids return 400", async () => {
  for (const body of [
    {},
    { studentId: "a", driveId: 1 },
    { studentId: [1], driveId: 1 },
    { studentId: true, driveId: 1 },
    { studentId: 1, driveId: 0 },
    { studentId: 1.5, driveId: 1 },
  ]) {
    assert.equal(
      (await createSelection(body)).status,
      400,
      JSON.stringify(body)
    );
  }

  assert.equal(
    (
      await request("POST", "/api/v1/selections", {
        token: TPO,
        body: undefined,
      })
    ).status,
    400
  );
});

// ------------------------------------------------------------------
// 9, 10. Duplicates and concurrency
// ------------------------------------------------------------------

test("duplicate selection for the same student returns 409", async () => {
  assert.equal(
    (await createSelection({ studentId: 1, driveId: 1 })).status,
    201
  );

  const sameDrive = await createSelection({
    studentId: 1,
    driveId: 1,
  });

  const otherDrive = await createSelection({
    studentId: 1,
    driveId: 2,
  });

  assert.equal(sameDrive.status, 409);
  assert.equal(
    sameDrive.body.error.code,
    "OFFICIAL_SELECTION_EXISTS"
  );

  assert.equal(otherDrive.status, 409);
  assert.equal(db.tables.studentSelection.length, 1);
});

test("duplicate requests create only one active selection", async () => {
  const first = await createSelection({
    studentId: 1,
    driveId: 1,
  });

  const second = await createSelection({
    studentId: 1,
    driveId: 1,
  });

  assert.equal(first.status, 201);
  assert.equal(second.status, 409);

  assert.equal(db.tables.studentSelection.length, 1);
});

test("a student cannot be selected for two different drives", async () => {
  const first = await createSelection({
    studentId: 1,
    driveId: 1,
  });

  const second = await createSelection({
    studentId: 1,
    driveId: 2,
  });

  assert.equal(first.status, 201);
  assert.equal(second.status, 409);

  assert.equal(db.tables.studentSelection.length, 1);
});

test("database P2002 unique constraint becomes a clean 409", async () => {
  db.hooks.createError.studentSelection = Object.assign(
    new Error("unique"),
    { code: "P2002" }
  );

  const res = await createSelection({
    studentId: 1,
    driveId: 1,
  });

  assert.equal(res.status, 409);
  assert.equal(
    res.body.error.code,
    "OFFICIAL_SELECTION_EXISTS"
  );
});

test("unexpected database failure returns generic 500", async () => {
  db.hooks.createError.studentSelection = new Error("connection lost");

  const res = await quietly(() =>
    createSelection({
      studentId: 1,
      driveId: 1,
    })
  );

  assert.equal(res.status, 500);
  assert.equal(res.body.error.code, "INTERNAL_ERROR");
  assert.equal(db.tables.studentSelection.length, 0);
});

// ------------------------------------------------------------------
// Selection Preview
// ------------------------------------------------------------------

test("preview: eligible student is READY and preview does not create a selection", async () => {
  const before = db.tables.studentSelection.length;

  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["24UCS001"],
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.message, "Selection preview completed.");

  assert.equal(res.body.data.driveId, 1);
  assert.equal(res.body.data.packageLPA, 10);

  assert.equal(res.body.data.summary.total, 1);
  assert.equal(res.body.data.summary.ready, 1);
  assert.equal(res.body.data.summary.blocked, 0);
  assert.equal(res.body.data.summary.skipped, 0);

  assert.equal(res.body.data.results[0].prn, "24UCS001");
  assert.equal(res.body.data.results[0].outcome, "READY");

  assert.equal(
    db.tables.studentSelection.length,
    before,
    "preview must not create a selection"
  );
});

test("preview: ineligible student is BLOCKED with eligibility reasons", async () => {
  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["24UCS002"],
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.data.summary.total, 1);
  assert.equal(res.body.data.summary.ready, 0);
  assert.equal(res.body.data.summary.blocked, 1);
  assert.equal(res.body.data.summary.skipped, 0);

  assert.equal(res.body.data.results[0].prn, "24UCS002");
  assert.equal(res.body.data.results[0].outcome, "BLOCKED");
  assert.ok(
    Array.isArray(res.body.data.results[0].reasons),
    "blocked result should contain reasons"
  );
});

test("preview: unknown PRN is BLOCKED", async () => {
  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["24UCS999"],
  });


  assert.equal(res.status, 200);
  assert.equal(res.body.data.summary.blocked, 1);
  assert.equal(res.body.data.summary.skipped, 0);
  assert.equal(res.body.data.results[0].outcome, "BLOCKED");
  assert.equal(
    res.body.data.results[0].reason,
    "STUDENT_NOT_FOUND"
  );

  assert.equal(
    res.body.data.results[0].message,
    "No student found with this PRN."
  );
});

test("preview: duplicate PRNs in one request are handled without creating selections", async () => {
  const before = db.tables.studentSelection.length;

  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["24UCS001", "24UCS001"],
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.data.summary.total, 2);

  assert.equal(
    res.body.data.results.filter(r => r.outcome === "READY").length,
    1
  );

  assert.equal(
    res.body.data.results.filter(r => r.outcome === "SKIPPED").length,
    1
  );

  assert.equal(
    db.tables.studentSelection.length,
    before,
    "duplicate preview must not create a selection"
  );
});

test("preview: a student already selected for another drive is BLOCKED", async () => {
  seedSelection(9, 2);

  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["24UCS003"],
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.data.results[0].outcome, "BLOCKED");
  assert.equal(
    res.body.data.results[0].reason,
    "ALREADY_SELECTED_OTHER_DRIVE"
  );
  assert.equal(db.tables.studentSelection.length, 1);
});

test("preview: a voided selection does not block a student", async () => {
  const row = seedSelection(9, 2);

  // Simulate a voided record as stored by the current selection schema.
  row.isVoided = true;

  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["24UCS003"],
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.data.results[0].outcome, "READY");
  assert.equal(db.tables.studentSelection.length, 1);
});

test("preview: more than 100 PRNs is rejected", async () => {
  const prns = Array.from(
    { length: 101 },
    (_, index) => `24UCS${String(index).padStart(3, "0")}`
  );

  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns,
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, "VALIDATION_ERROR");
});

test("preview: exactly 100 PRNs is accepted for processing", async () => {
  const prns = Array.from(
    { length: 100 },
    (_, index) => `24UCS${String(index).padStart(3, "0")}`
  );

  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns,
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.data.summary.total, 100);
});

test("preview: malformed PRN is BLOCKED", async () => {
  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["PRN001"],
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.data.summary.blocked, 1);
  assert.equal(res.body.data.results[0].outcome, "BLOCKED");
  assert.equal(
    res.body.data.results[0].reason,
    "INVALID_PRN_FORMAT"
  );
});

test("preview: cancelled drive is rejected", async () => {
  const res = await previewSelections({
    driveId: 3,
    packageLPA: 10,
    prns: ["24UCS001"],
  });

  assert.equal(res.status, 422);
  assert.equal(res.body.error.code, "DRIVE_CLOSED");
});

test("preview: missing drive is rejected", async () => {
  const res = await previewSelections({
    driveId: 999,
    packageLPA: 10,
    prns: ["24UCS001"],
  });

  assert.equal(res.status, 404);
  assert.equal(res.body.error.code, "DRIVE_NOT_FOUND");
});

test("preview: inactive company is rejected", async () => {
  const res = await previewSelections({
    driveId: 5,
    packageLPA: 10,
    prns: ["24UCS001"],
  });

  assert.equal(res.status, 422);
  assert.equal(res.body.error.code, "COMPANY_INACTIVE");
});

test("preview: job role belonging to another company is rejected", async () => {
  const res = await previewSelections({
    driveId: 6,
    packageLPA: 10,
    prns: ["24UCS001"],
  });

  assert.equal(res.status, 422);
  assert.equal(
    res.body.error.code,
    "JOB_ROLE_COMPANY_MISMATCH"
  );
});

test("preview: missing PRNs are rejected", async () => {
  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, "VALIDATION_ERROR");
});

test("preview: empty PRN list is rejected", async () => {
  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: [],
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, "VALIDATION_ERROR");
});

test("preview: malformed drive ID is rejected", async () => {
  const res = await previewSelections({
    driveId: "abc",
    packageLPA: 10,
    prns: ["24UCS001"],
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.error.code, "VALIDATION_ERROR");
});

test("preview: invalid packageLPA is rejected", async () => {
  for (const packageLPA of [
    undefined,
    null,
    "",
    "abc",
    true,
    0,
    -1,
  ]) {
    const res = await previewSelections({
      driveId: 1,
      packageLPA,
      prns: ["24UCS001"],
    });

    assert.equal(
      res.status,
      400,
      `packageLPA ${JSON.stringify(packageLPA)}`
    );

    assert.equal(res.body.error.code, "VALIDATION_ERROR");
  }
});

test("preview: mixed PRNs return READY and BLOCKED outcomes", async () => {
  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: [
      "24UCS001",
      "24UCS002",
      "24UCS999",
    ],
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.data.summary.total, 3);
  assert.equal(res.body.data.summary.ready, 1);
  assert.equal(res.body.data.summary.blocked, 2);
  assert.equal(res.body.data.summary.skipped, 0);

  const outcomes = res.body.data.results.map(r => r.outcome);

  assert.ok(outcomes.includes("READY"));
  assert.equal(
    outcomes.filter(outcome => outcome === "BLOCKED").length,
    2
  );
  assert.ok(!outcomes.includes("SKIPPED"));
});

test("preview: does not write or update any selection records", async () => {
  seedSelection(1, 2);

  const before = structuredClone(db.tables.studentSelection);

  await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: [
      "24UCS001",
      "24UCS002",
      "24UCS003",
      "24UCS999",
    ],
  });

  assert.deepEqual(
    db.tables.studentSelection,
    before,
    "preview must remain read-only"
  );
});

test("preview: active TPO-approved exception makes an otherwise ineligible student READY without writing", async () => {
  db.tables.driveEligibilityException.push({
    id: 1,
    studentId: 8,
    driveId: 1,
    isActive: true,
  });

  const before = structuredClone(db.tables.studentSelection);

  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["24UCS002"],
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.data.summary.ready, 1);
  assert.equal(res.body.data.summary.blocked, 0);
  assert.equal(res.body.data.results[0].prn, "24UCS002");
  assert.equal(res.body.data.results[0].outcome, "READY");
  assert.equal(res.body.data.results[0].reason, "ELIGIBLE");
  assert.equal(eligibilityCalls.length, 1);
  assert.equal(eligibilityCalls[0].args[4], true);
  assert.deepEqual(db.tables.studentSelection, before);
});

test("preview: inactive student with an active exception remains BLOCKED", async () => {
  db.tables.user.find(u => u.id === 18).isActive = false;
  db.tables.driveEligibilityException.push({
    id: 1,
    studentId: 8,
    driveId: 1,
    isActive: true,
  });

  const res = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["24UCS002"],
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.data.summary.ready, 0);
  assert.equal(res.body.data.summary.blocked, 1);
  assert.equal(res.body.data.results[0].outcome, "BLOCKED");
  assert.equal(res.body.data.results[0].reason, "STUDENT_INACTIVE");
});

test("preview and bulk selection: 2-letter institutional PRN format is accepted", async () => {
  db.tables.user.push({
    id: 21,
    name: "Two Letter Student",
    email: "22cs001@x.edu",
    role: "STUDENT",
    isActive: true,
  });
  db.tables.student.push({
    id: 11,
    userId: 21,
    PRN: "22CS001",
    departmentId: 1,
    graduationYear: 2026,
    academicPathway: "HSC",
    CGPA: 8.5,
    tenthPercentage: 85,
    twelfthPercentage: 80,
    diplomaPercentage: null,
    activeBacklogs: 0,
  });

  const previewRes = await previewSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["22CS001"],
  });

  assert.equal(previewRes.status, 200);
  assert.equal(previewRes.body.data.summary.ready, 1);
  assert.equal(previewRes.body.data.results[0].outcome, "READY");

  const bulkRes = await createBulkSelections({
    driveId: 1,
    packageLPA: 10,
    prns: ["22CS001"],
  });

  assert.equal(bulkRes.status, 200);
  assert.equal(bulkRes.body.data.successful, 1);
  assert.equal(bulkRes.body.data.results[0].status, "SUCCESS");
});

test("bulk selection: mid-loop drive cancellation returns DRIVE_CLOSED instead of INTERNAL_ERROR", async () => {
  const realTransaction = prismaRef.$transaction;
  let calls = 0;
  prismaRef.$transaction = async (fn) => {
    calls += 1;
    if (calls === 2) {
      db.tables.placementDrive.find(d => d.id === 1).status = "CANCELLED";
    }
    return realTransaction(fn);
  };

  try {
    const bulkRes = await createBulkSelections({
      driveId: 1,
      packageLPA: 10,
      prns: ["24UCS001", "24UCS003"],
    });

    assert.equal(bulkRes.status, 200);
    assert.equal(bulkRes.body.data.successful, 1);
    assert.equal(bulkRes.body.data.failed, 1);
    assert.equal(bulkRes.body.data.results[0].status, "SUCCESS");
    assert.equal(bulkRes.body.data.results[1].status, "FAILED");
    assert.equal(bulkRes.body.data.results[1].code, "DRIVE_CLOSED");
  } finally {
    prismaRef.$transaction = realTransaction;
  }
});

// ------------------------------------------------------------------
// 11, 12, 13. Detail and offer status
// ------------------------------------------------------------------

test("detail returns student, drive, company, job role, package and status", async () => {
  const row = seedSelection(1, 1, "SELECTED", 11);

  const ok = await request(
    "GET",
    `/api/v1/selections/${row.id}`,
    { token: TPO }
  );

  assert.equal(ok.status, 200);
  assert.equal(ok.body.data.PRN, "PRN001");
  assert.equal(ok.body.data.company.name, "Acme");
  assert.equal(ok.body.data.jobRole.title, "SDE");
  assert.equal(ok.body.data.drive.title, "Acme SDE");
  assert.equal(ok.body.data.packageLPA, 11);
  assert.equal(ok.body.data.status, "SELECTED");

  assert.equal(
    (await request("GET", "/api/v1/selections/999", {
      token: TPO,
    })).status,
    404
  );

  assert.equal(
    (await request("GET", "/api/v1/selections/abc", {
      token: TPO,
    })).status,
    400
  );
});

test("status update validates missing selection, invalid status and ID", async () => {
  const row = seedSelection(1, 1);

  assert.equal(
    (
      await request(
        "PATCH",
        "/api/v1/selections/999/status",
        {
          token: TPO,
          body: { status: "OFFER_ACCEPTED" },
        }
      )
    ).status,
    404
  );

  for (const status of [
    "BOGUS",
    "",
    null,
    undefined,
    5,
    ["OFFER_ACCEPTED"],
    "offer_accepted",
  ]) {
    assert.equal(
      (
        await request(
          "PATCH",
          `/api/v1/selections/${row.id}/status`,
          {
            token: TPO,
            body: { status },
          }
        )
      ).status,
      400
    );
  }

  assert.equal(
    (
      await request(
        "PATCH",
        "/api/v1/selections/abc/status",
        {
          token: TPO,
          body: { status: "OFFER_ACCEPTED" },
        }
      )
    ).status,
    400
  );

  assert.equal(
    db.tables.studentSelection[0].status,
    "SELECTED"
  );
});

for (const status of [
  "OFFER_ACCEPTED",
  "OFFER_DECLINED",
]) {
  test(`status update to ${status} succeeds and keeps the selection`, async () => {
    const row = seedSelection(1, 1);

    const res = await request(
      "PATCH",
      `/api/v1/selections/${row.id}/status`,
      {
        token: TPO,
        body: { status },
      }
    );

    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, status);
    assert.equal(db.tables.studentSelection.length, 1);
    assert.equal(db.tables.studentSelection[0].status, status);

    assert.equal(
      (
        await request(
          "GET",
          `/api/v1/selections/${row.id}`,
          { token: TPO }
        )
      ).body.data.status,
      status
    );
  });
}

test("declined selection still counts against the one-selection policy", async () => {
  const row = seedSelection(1, 1);

  await request(
    "PATCH",
    `/api/v1/selections/${row.id}/status`,
    {
      token: TPO,
      body: { status: "OFFER_DECLINED" },
    }
  );

  assert.equal(
    (await createSelection({ studentId: 1, driveId: 2 })).status,
    409
  );
});

test("final statuses cannot be changed; repeating the same status is harmless", async () => {
  const row = seedSelection(1, 1, "OFFER_ACCEPTED");

  assert.equal(
    (
      await request(
        "PATCH",
        `/api/v1/selections/${row.id}/status`,
        {
          token: TPO,
          body: { status: "OFFER_DECLINED" },
        }
      )
    ).status,
    422
  );

  assert.equal(
    (
      await request(
        "PATCH",
        `/api/v1/selections/${row.id}/status`,
        {
          token: TPO,
          body: { status: "OFFER_ACCEPTED" },
        }
      )
    ).status,
    200
  );
});

test("accept and decline racing each other produce exactly one winner", async () => {
  const row = seedSelection(1, 1);

  const results = await Promise.all(
    ["OFFER_ACCEPTED", "OFFER_DECLINED"].map(status =>
      request(
        "PATCH",
        `/api/v1/selections/${row.id}/status`,
        {
          token: TPO,
          body: { status },
        }
      )
    )
  );

  assert.equal(
    results.filter(r => r.status === 200).length,
    1
  );

  assert.ok(results.some(r => r.status === 409));
});

// ------------------------------------------------------------------
// 14. List: pagination and filters
// ------------------------------------------------------------------

const seedListData = () => {
  seedSelection(1, 1, "SELECTED", 10, 1);
  seedSelection(3, 2, "OFFER_ACCEPTED", 8, 2);
  seedSelection(4, 2, "OFFER_DECLINED", 20, 3);
  seedSelection(6, 4, "SELECTED", 6, 4);
};

const list = query =>
  request("GET", "/api/v1/selections", {
    token: TPO,
    query,
  });


test("list returns flattened rows with pagination, newest first", async () => {
  seedListData();

  const res = await list({});

  assert.equal(res.status, 200);
  assert.equal(res.body.pagination.total, 4);

  assert.deepEqual(
    res.body.data.map(r => r.PRN),
    ["PRN006", "PRN004", "PRN003", "PRN001"]
  );

  assert.deepEqual(
    Object.keys(res.body.data[0]).sort(),
    [
      "PRN",
      "company",
      "companyId",
      "department",
      "driveId",
      "graduationYear",
      "isVoided",
      "jobRole",
      "packageLPA",
      "selectedAt",
      "selectionId",
      "status",
      "studentId",
      "studentName",
      "version",
    ]
  );
});

test("list pagination and validation work", async () => {
  seedListData();

  const second = await list({
    limit: "3",
    page: "2",
  });

  assert.equal(second.body.data.length, 1);

  assert.deepEqual(second.body.pagination, {
    page: 2,
    limit: 3,
    total: 4,
    totalPages: 2,
  });

  for (const query of [
    { page: "0" },
    { page: "x" },
    { limit: "0" },
    { limit: "101" },
    { limit: "1.5" },
  ]) {
    assert.equal(
      (await list(query)).status,
      400,
      JSON.stringify(query)
    );
  }
});

test("list filters by department, graduation year, company, drive and status", async () => {
  seedListData();

  const prns = async query =>
    (await list(query)).body.data.map(r => r.PRN).sort().join();

  assert.equal(await prns({ departmentId: "2" }), "PRN004");
  assert.equal(await prns({ graduationYear: "2025" }), "PRN003");
  assert.equal(await prns({ companyId: "3" }), "PRN003,PRN004");
  assert.equal(await prns({ driveId: "4" }), "PRN006");
  assert.equal(await prns({ status: "OFFER_ACCEPTED" }), "PRN003");

  assert.equal(
    await prns({
      departmentId: "1",
      graduationYear: "2026",
      status: "SELECTED",
    }),
    "PRN001,PRN006"
  );

  assert.equal(await prns({ departmentId: "999" }), "");
});

test("list searches by PRN, student name, company and job role", async () => {
  seedListData();

  const count = async search =>
    (await list({ search })).body.data.length;

  assert.equal(await count("prn001"), 1);
  assert.equal(await count("student 3"), 1);
  assert.equal(await count("beta"), 2);
  assert.equal(await count("analyst"), 2);
  assert.equal(await count("   "), 4);
});

test("list sorting works and unsafe sort/filter values return 400", async () => {
  seedListData();

  assert.deepEqual(
    (await list({
      sortBy: "packageLPA",
      sortOrder: "asc",
    })).body.data.map(r => r.packageLPA),
    [6, 8, 10, 20]
  );

  assert.deepEqual(
    (await list({
      sortBy: "studentName",
      sortOrder: "asc",
    })).body.data.map(r => r.PRN),
    ["PRN001", "PRN003", "PRN004", "PRN006"]
  );

  for (const query of [
    { sortBy: "passwordHash" },
    { sortBy: "constructor" },
    { sortOrder: "sideways" },
    { status: "BOGUS" },
    { departmentId: "x" },
    { companyId: "1.5" },
    { driveId: "0" },
    { graduationYear: "20x6" },
    { graduationYear: "1800" },
    { departmentId: ["1"] },
    { search: ["a"] },
  ]) {
    assert.equal(
      (await list(query)).status,
      400,
      JSON.stringify(query)
    );
  }
});

// ------------------------------------------------------------------
// 4. Student sees only their own selection
// ------------------------------------------------------------------

test("student sees only their own selection", async () => {
  seedSelection(1, 1, "SELECTED", 10);
  seedSelection(3, 2, "OFFER_ACCEPTED", 8);

  const mine = await request(
    "GET",
    "/api/v1/students/me/selection",
    { token: studentToken(1) }
  );

  const other = await request(
    "GET",
    "/api/v1/students/me/selection",
    { token: studentToken(3) }
  );

  assert.equal(mine.status, 200);
  assert.equal(mine.body.data.studentId, 1);
  assert.equal(mine.body.data.company.name, "Acme");
  assert.equal(mine.body.data.packageLPA, 10);

  assert.equal(other.body.data.studentId, 3);
  assert.equal(other.body.data.status, "OFFER_ACCEPTED");
});

test("client-supplied studentId is ignored", async () => {
  seedSelection(1, 1, "SELECTED", 10);
  seedSelection(3, 2, "OFFER_ACCEPTED", 8);

  const res = await request(
    "GET",
    "/api/v1/students/me/selection",
    {
      token: studentToken(1),
      query: { studentId: "3" },
      body: { studentId: 3 },
    }
  );

  assert.equal(res.body.data.studentId, 1);
});

test("student without selection gets null; account without profile gets 404", async () => {
  const none = await request(
    "GET",
    "/api/v1/students/me/selection",
    { token: studentToken(2) }
  );

  assert.equal(none.status, 200);
  assert.equal(none.body.data, null);

  db.tables.user.push({
    id: 99,
    name: "No Profile",
    email: "np@x.edu",
    role: "STUDENT",
    isActive: true,
    mustChangePassword: false,
  });

  const orphan = await request(
    "GET",
    "/api/v1/students/me/selection",
    { token: tokenFor(99, "STUDENT") }
  );

  assert.equal(orphan.status, 404);
});

// ------------------------------------------------------------------
// 16. OPTIONAL: Real PostgreSQL integration test
// ------------------------------------------------------------------

const realDatabaseUrl = process.env.TEST_DATABASE_URL;

if (
  realDatabaseUrl &&
  !realDatabaseUrl.includes("tpo_placement_test_db")
) {
  throw new Error(
    "TEST_DATABASE_URL must point to tpo_placement_test_db"
  );
}

test(
  "REAL POSTGRES: concurrent selection requests and inactive student",
  {
    skip:
      !realDatabaseUrl &&
      "set TEST_DATABASE_URL to run against PostgreSQL",
  },
  async () => {
    const { PrismaClient } = require("@prisma/client");

    const real = new PrismaClient({
      datasources: {
        db: { url: realDatabaseUrl },
      },
    });

    const suffix = `${Date.now()}`;
    const created = {};

    try {
      for (const key of [
        "student",
        "placementDrive",
        "studentSelection",
        "user",
        "company",
        "jobRole",
        "department",
      ]) {
        prismaRef[key] = real[key];
      }

      prismaRef.$transaction = (...args) =>
        real.$transaction(...args);

      created.department = await real.department.create({
        data: {
          name: `Dept ${suffix}`,
          code: `D${suffix}`.slice(0, 12),
        },
      });

      created.tpo = await real.user.create({
        data: {
          name: "TPO",
          email: `tpo-${suffix}@test.local`,
          passwordHash: "x",
          role: "TPO",
        },
      });

      created.userA = await real.user.create({
        data: {
          name: "A",
          email: `a-${suffix}@test.local`,
          passwordHash: "x",
          role: "STUDENT",
        },
      });

      created.userB = await real.user.create({
        data: {
          name: "B",
          email: `b-${suffix}@test.local`,
          passwordHash: "x",
          role: "STUDENT",
        },
      });

      created.studentA = await real.student.create({
        data: {
          userId: created.userA.id,
          PRN: `A${suffix}`,
          departmentId: created.department.id,
          graduationYear: 2026,
          academicPathway: "HSC",
        },
      });

      created.studentB = await real.student.create({
        data: {
          userId: created.userB.id,
          PRN: `B${suffix}`,
          departmentId: created.department.id,
          graduationYear: 2026,
          academicPathway: "HSC",
        },
      });

      created.company = await real.company.create({
        data: { name: `Co ${suffix}` },
      });

      created.jobRole = await real.jobRole.create({
        data: {
          companyId: created.company.id,
          title: "SDE",
        },
      });

      created.drive = await real.placementDrive.create({
        data: {
          companyId: created.company.id,
          jobRoleId: created.jobRole.id,
          title: `Drive ${suffix}`,
          packageLPA: 10,
        },
      });

      const token = tokenFor(created.tpo.id, "TPO");

      const results = await quietly(() =>
        Promise.all(
          Array.from(
            { length: 8 },
            () =>
              request("POST", "/api/v1/selections", {
                token,
                body: {
                  studentId: created.studentA.id,
                  driveId: created.drive.id,
                  packageLPA: 10,
                },
              })
          )
        )
      );

      const statuses = results
        .map(r => r.status)
        .sort();

      assert.deepEqual(
        statuses,
        [201, 409, 409, 409, 409, 409, 409, 409]
      );

      assert.ok(
        results
          .filter(r => r.status === 409)
          .every(
            r =>
              r.body.error.code ===
              "OFFICIAL_SELECTION_EXISTS"
          )
      );

      assert.equal(
        await real.studentSelection.count({
          where: { studentId: created.studentA.id },
        }),
        1
      );

      await real.user.update({
        where: { id: created.userB.id },
        data: { isActive: false },
      });

      const inactive = await createSelection(
        {
          studentId: created.studentB.id,
          driveId: created.drive.id,
        },
        token
      );

      assert.equal(inactive.status, 422);
      assert.equal(
        inactive.body.error.code,
        "STUDENT_INACTIVE"
      );

      assert.equal(
        await real.studentSelection.count({
          where: { studentId: created.studentB.id },
        }),
        0
      );
    } finally {
      await real.studentSelection
        .deleteMany({
          where: {
            driveId: created.drive?.id ?? -1,
          },
        })
        .catch(() => { });

      if (created.drive) {
        await real.placementDrive
          .delete({ where: { id: created.drive.id } })
          .catch(() => { });
      }

      if (created.jobRole) {
        await real.jobRole
          .delete({ where: { id: created.jobRole.id } })
          .catch(() => { });
      }

      if (created.company) {
        await real.company
          .delete({ where: { id: created.company.id } })
          .catch(() => { });
      }

      for (const student of [
        created.studentA,
        created.studentB,
      ]) {
        if (student) {
          await real.student
            .delete({ where: { id: student.id } })
            .catch(() => { });
        }
      }

      for (const user of [
        created.userA,
        created.userB,
        created.tpo,
      ]) {
        if (user) {
          await real.user
            .delete({ where: { id: user.id } })
            .catch(() => { });
        }
      }

      if (created.department) {
        await real.department
          .delete({
            where: { id: created.department.id },
          })
          .catch(() => { });
      }

      await real.$disconnect();
    }
  }
);
