const test = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { once } = require("node:events");
const express = require("express");
const ExcelJS = require("exceljs");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "academic-import-test";
const prismaPath = require.resolve("../src/prismaClient");
const prisma = {};
require.cache[prismaPath] = { exports: prisma };
const importRoutes = require("../src/routes/import.routes");
const studentRoutes = require("../src/routes/student.routes");

const header = "PRN,name,email,departmentCode,graduationYear,academicPathway,CGPA,tenthPercentage,twelfthPercentage,diplomaPercentage,activeBacklogs";
const makeRow = (prn, email, department = "CSE") =>
    [prn, "Test Student", email, department, "2027", "HSC", "8", "85", "80", "", "0"];

async function connect(t) {
    const app = express();
    app.use("/api/v1/import", importRoutes);
    app.use("/api/v1/students", studentRoutes);
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    t.after(() => new Promise((resolve) => server.close(resolve)));
    return (path, { user, rows, filename = "students.csv", buffer, method = "GET", mimeType } = {}) => {
        const headers = user ? {
            Authorization: "Bearer " + jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET),
        } : {};
        let body;
        if (rows || buffer) {
            body = new FormData();
            body.append("file", new Blob([buffer ?? [header, ...rows.map((row) => row.join(","))].join("\n")], {
                type: mimeType,
            }), filename);
        }
        return fetch("http://127.0.0.1:" + server.address().port + "/api/v1/" + path, { method, headers, body });
    };
}

test("import templates, validation, access rules and batch history", async (t) => {
    const tpo = { id: 1, role: "TPO", isActive: true };
    const student = { id: 2, role: "STUDENT", isActive: true };
    Object.assign(prisma, {
        department: { findMany: async () => [{ id: 1, code: "CSE" }] },
        user: {
            findUnique: async ({ where }) => [tpo, student].find(({ id }) => id === where.id),
            findMany: async () => [{ email: "taken@example.test" }],
        },
        student: { findMany: async () => [{ PRN: "EXISTING" }] },
        academicImportBatch: {
            async findMany({ where, skip, take }) {
                assert.deepEqual(where, { importedByUserId: tpo.id });
                assert.equal(skip, 2);
                assert.equal(take, 2);
                return [{ id: 7 }];
            },
            async count({ where }) {
                assert.deepEqual(where, { importedByUserId: tpo.id });
                return 3;
            },
        },
        $transaction: (queries) => Promise.all(queries),
    });
    const request = await connect(t);
    const base = "import/students";
    const row = makeRow("00123", "test@example.test");
    const validate = (options) => request(base + "/validate", { user: tpo, method: "POST", ...options });

    assert.equal((await validate({ user: null, rows: [row] })).status, 401);
    assert.equal((await validate({ user: student, rows: [row] })).status, 403);
    for (const path of ["", "/commit", "/5/retry", "/5/recover"]) {
        assert.equal((await request(base + path, { user: student, method: "POST" })).status, 403);
    }
    assert.equal((await request(base + "/5", { user: student })).status, 403);
    assert.equal((await validate({ rows: [row], filename: "students.txt" })).status, 400);
    assert.equal((await validate({ buffer: Buffer.alloc(2 * 1024 * 1024 + 1) })).status, 400);
    assert.equal((await validate({ buffer: Buffer.from("PRN,name\n1,Test") })).status, 400);
    assert.equal((await validate({ buffer: Buffer.from("invalid"), filename: "invalid.xlsx" })).status, 400);

    const csvTemplate = await request(base + "/template", { user: tpo });
    assert.match(csvTemplate.headers.get("content-disposition"), /template\.csv/);
    assert.equal((await csvTemplate.text()).trim(), header);
    const result = await validate({
        rows: [row, row, makeRow("2", "taken@example.test"),
            makeRow("EXISTING", "other@example.test"), makeRow("4", "bad@example.test", "BAD")],
    });
    assert.equal(result.status, 200);
    const preview = await result.json();
    assert.equal(preview.totalRows, 5);
    assert.equal(preview.validRows, 1);
    assert.deepEqual(preview.failedRows.map(({ rowNumber }) => rowNumber), [3, 4, 5, 6]);
    for (const newline of ["\n", "\r\n", "\r"]) {
        const multiline = makeRow("00555", "lines@example.test", "BAD");
        multiline[1] = '"Élodie' + newline + 'Student"';
        const buffer = Buffer.from(["\uFEFF" + header, "", "  ", multiline.join(","), "\t", row.join(","), row.join(",")].join(newline));
        const response = await validate({ buffer, filename: "students.CSV" });
        assert.deepEqual((await response.json()).failedRows.map(({ rowNumber }) => rowNumber), [4, 8]);
    }

    const excelTemplate = await request(base + "/template?format=xlsx", { user: tpo });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(await excelTemplate.arrayBuffer()));
    const sheet = workbook.worksheets[0];
    assert.equal(sheet.getRow(1).values.slice(1).join(","), header);
    sheet.addRow([...row.slice(0, 7), 0.85, "80", "", "0"]);
    sheet.getCell("H2").numFmt = "0%";
    sheet.addRow(row);
    const excel = await validate({ buffer: await workbook.xlsx.writeBuffer(), filename: "students.xlsx" });
    const excelPreview = await excel.json();
    assert.equal(excelPreview.validRows, 1);
    assert.equal(excelPreview.failedRows[0].PRN, "00123");
    assert.equal(excelPreview.failedRows[0].rowNumber, 3);
    const conflicts = await validate({ rows: [
        makeRow("abc", "taken@example.test"), makeRow("ABC", "fresh@example.test"),
        makeRow("existing", "new@example.test"), makeRow("xyz", "NEW@example.test"),
    ] });
    assert.equal((await conflicts.json()).validRows, 0);
    sheet.getRow(7).values = makeRow("007", "seven@example.test");
    sheet.getCell("G7").value = { error: "#VALUE!" };
    const gaps = await validate({ buffer: await workbook.xlsx.writeBuffer(), filename: "students.xlsx" });
    assert.deepEqual((await gaps.json()).failedRows.map(({ rowNumber }) => rowNumber), [3, 7]);

    sheet.getCell("L1").value = "PRN";
    const duplicateHeaders = await workbook.xlsx.writeBuffer();
    const empty = new ExcelJS.Workbook();
    empty.addWorksheet("Students").addRow(header.split(","));
    const invalidFiles = [
        ["empty.csv", Buffer.alloc(0)], ["bad.csv", Buffer.from(header + '\n"unterminated')],
        ["duplicate.csv", Buffer.from(header + ",PRN\n" + row.join(",") + ",1")],
        ["empty.xlsx", await empty.xlsx.writeBuffer()], ["bad.xlsx", Buffer.from("invalid")],
        ["duplicate.xlsx", duplicateHeaders],
    ];
    for (const endpoint of ["/validate", "/commit"]) {
        const disguised = await request(base + endpoint, {
            user: tpo, method: "POST", rows: [row], filename: "students.txt", mimeType: "text/csv",
        });
        assert.equal(disguised.status, 400);
        for (const [filename, buffer] of invalidFiles) {
            const response = await request(base + endpoint, { user: tpo, method: "POST", filename, buffer });
            assert.equal(response.status, 400, endpoint + " " + filename);
        }
    }

    assert.equal((await request(base + "?limit=101", { user: tpo })).status, 400);
    const history = await request(base + "?page=2&limit=2", { user: tpo });
    assert.deepEqual(await history.json(), {
        success: true, batches: [{ id: 7 }], pagination: { page: 2, limit: 2, total: 3, totalPages: 2 },
    });
});

test("legacy CSV upload and Excel commit use the existing row processor", async (t) => {
    const owner = { id: 1, role: "TPO", isActive: true };
    const batches = [];
    const rows = [];
    const students = [];
    const users = [owner];
    const matches = (row, where) => Object.entries(where)
        .every(([key, value]) => {
            if (key === "batch") return matches(batches.find(({ id }) => id === row.batchId), value);
            if (key === "OR") return value.some((filter) => matches(row, filter));
            return row[key] === value;
        });
    const update = (records) => async ({ where, data }) => {
        const record = records.find((row) => matches(row, where));
        if (record) Object.assign(record, data);
        return { count: Number(Boolean(record)) };
    };
    Object.assign(prisma, {
        department: { findMany: async () => [{ id: 1, code: "CSE" }] },
        user: {
            findUnique: async ({ where }) => users.find((user) => matches(user, where)),
            create: async ({ data }) => {
                const user = { id: users.length + 1, ...data };
                users.push(user);
                return user;
            },
        },
        student: {
            findUnique: async ({ where }) => students.find((student) => matches(student, where)),
            create: async ({ data }) => {
                const student = { id: students.length + 1, ...data };
                students.push(student);
                return student;
            },
        },
        academicImportBatch: {
            async create({ data: { rows: input, ...data } }) {
                const batch = { id: batches.length + 1, ...data };
                const batchRows = input.create.map((row, index) => ({
                    id: rows.length + index + 1, batchId: batch.id, ...row,
                }));
                rows.push(...batchRows);
                batches.push(batch);
                return { ...batch, rows: batchRows };
            },
            findUniqueOrThrow: async ({ where }) => batches.find((batch) => matches(batch, where)),
            updateMany: update(batches),
        },
        academicImportRow: {
            updateMany: update(rows),
            findFirst: async ({ where }) => rows.find((row) => matches(row, where)),
            findMany: async ({ where }) => rows.filter((row) => matches(row, where)),
            async groupBy({ where }) {
                const counts = {};
                for (const row of rows.filter((item) => matches(item, where))) {
                    counts[row.status] = (counts[row.status] ?? 0) + 1;
                }
                return Object.entries(counts).map(([status, total]) => ({ status, _count: { _all: total } }));
            },
        },
        $queryRaw: async (_sql, id, batchId, processingToken) =>
            rows.filter((row) => matches(row, { id, batchId, processingToken, status: "PROCESSING" })),
        $transaction: async (callback) => callback(prisma),
    });

    const request = await connect(t);
    const row = makeRow("00123", "csv@example.test");
    const csv = await request("import/students", { user: owner, method: "POST", rows: [row, row] });
    assert.equal(csv.status, 200);
    assert.match(csv.headers.get("cache-control"), /no-store/);
    const csvResult = await csv.json();
    assert.equal(csvResult.successfulRows, 1);
    assert.equal(csvResult.failedRows, 1);
    assert.deepEqual(csvResult.errors.map(({ rowNumber }) => rowNumber), [3]);

    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Students");
    sheet.addRow(header.split(","));
    sheet.addRow(makeRow("00456", "xlsx@example.test"));
    sheet.getCell("H2").value = 0.85;
    sheet.getCell("H2").numFmt = "0%";
    const excel = await request("import/students/commit", {
        user: owner, method: "POST", filename: "students.xlsx", buffer: await workbook.xlsx.writeBuffer(),
    });
    assert.equal(excel.status, 200);
    assert.equal((await excel.json()).successfulRows, 1);
    assert.deepEqual(students.map(({ PRN, tenthPercentage }) => [PRN, tenthPercentage]), [["00123", 85], ["00456", 85]]);
    assert.deepEqual(batches.map(({ status, processingToken }) => [status, processingToken]), [
        ["COMPLETED_WITH_ERRORS", null], ["COMPLETED", null],
    ]);
    assert.ok(!Object.hasOwn(csvResult.credentials[0], "temporaryPassword"));
    assert.ok(await bcrypt.compare("00123", users.find(({ email }) => email === "csv@example.test").passwordHash));
    const chained = await request("import/students/commit", {
        user: owner, method: "POST",
        rows: [makeRow("NEW", "csv@example.test"), makeRow("NEW", "fresh@example.test")],
    });
    assert.equal((await chained.json()).failedRows, 2);
    assert.equal(students.length, 2);
    prisma.academicImportRow.updateMany = async () => { throw new Error("Simulated claim failure"); };
    const interrupted = await request("import/students/commit", { user: owner, method: "POST", rows: [row] });
    assert.equal(interrupted.status, 500);
    assert.equal(batches.at(-1).processingToken, null);
    assert.equal(rows.at(-1).status, "PENDING");
});

const databaseUrl = process.env.TEST_DATABASE_URL;
test("PostgreSQL: CSV and Excel commit, row errors, and student read endpoints", {
    skip: !databaseUrl && "set TEST_DATABASE_URL to a migrated disposable PostgreSQL database",
}, async (t) => {
    const { PrismaClient } = require("@prisma/client");
    const real = new PrismaClient({ datasources: { db: { url: databaseUrl } } });
    for (const model of ["user", "student", "department", "academicImportBatch", "academicImportRow", "studentSelection"]) {
        prisma[model] = real[model];
    }
    prisma.$transaction = real.$transaction.bind(real);
    const suffix = randomUUID().slice(0, 12);
    const emails = ["owner", "other", "csv", "excel", "recovered"].map((name) => name + "-" + suffix + "@example.test");
    const departmentCode = "T" + suffix.toUpperCase();
    const request = await connect(t);
    try {
        const [tpo, other] = await Promise.all(emails.slice(0, 2).map((email) => real.user.create({
            data: { email, name: "Import test TPO", passwordHash: "unused", role: "TPO" },
        })));
        await real.department.create({ data: { code: departmentCode, name: "Import " + suffix } });
        const base = "import/students";
        const csvRow = makeRow("00" + suffix + "C", emails[2], departmentCode);
        const csvResponse = await request(base, { user: tpo, method: "POST", rows: [csvRow, csvRow] });
        assert.equal(csvResponse.status, 200);
        const csv = await csvResponse.json();
        assert.equal(csv.successfulRows, 1);
        assert.equal(csv.errors[0].rowNumber, 3);

        const workbook = new ExcelJS.Workbook();
        const sheet = workbook.addWorksheet("Students");
        sheet.addRow(header.split(","));
        const excelRow = makeRow("00" + suffix + "E", emails[3], departmentCode);
        sheet.addRow(excelRow);
        sheet.getRow(8).values = excelRow;
        sheet.getCell("G8").value = "invalid";
        const excelResponse = await request(base + "/commit", {
            user: tpo, method: "POST", buffer: await workbook.xlsx.writeBuffer(), filename: "students.xlsx",
        });
        assert.equal(excelResponse.status, 200);
        const excel = await excelResponse.json();
        assert.equal(excel.successfulRows, 1);
        assert.equal(excel.errors[0].rowNumber, 8);
        assert.equal((await request(base + "/" + csv.batchId, { user: other })).status, 403);
        const details = await request(base + "/" + csv.batchId, { user: tpo });
        assert.equal((await details.json()).failedRows[0].rowNumber, 3);
        assert.equal((await (await request(base, { user: tpo })).json()).pagination.total, 2);

        const imported = await real.user.findUnique({ where: { email: emails[3] }, include: { studentProfile: true } });
        assert.equal(imported.studentProfile.PRN, excelRow[0].toUpperCase());
        assert.ok(await bcrypt.compare(imported.studentProfile.PRN, imported.passwordHash));
        assert.equal(imported.mustChangePassword, true);
        assert.ok(!Object.hasOwn(excel.credentials[0], "temporaryPassword"));
        assert.equal((await request("students", { user: tpo })).status, 200);
        assert.equal((await request("students/" + imported.studentProfile.id, { user: tpo })).status, 200);
        assert.equal((await request("students/me", { user: imported })).status, 200);

        const batchId = csv.batchId;
        const act = (action) => request(base + "/" + batchId + "/" + action, { user: tpo, method: "POST" });
        const race = async (actions) => {
            const responses = await Promise.all(actions.map(act));
            assert.deepEqual(responses.map(({ status }) => status).sort(), [200, 409, 409]);
        };
        await race(["retry", "retry", "recover"]);
        const failed = await real.academicImportRow.findFirst({ where: { batchId, rowNumber: 3 } });
        assert.equal(failed.attemptCount, 2);
        const active = { status: "PROCESSING", processingToken: randomUUID(), processingStartedAt: new Date() };
        await real.academicImportBatch.update({ where: { id: batchId }, data: active });
        assert.equal((await act("recover")).status, 409);
        const getBatch = () => real.academicImportBatch.findUnique({ where: { id: batchId } });
        assert.equal((await getBatch()).processingToken, active.processingToken);
        const processingStartedAt = new Date(Date.now() - 20 * 60_000);
        await real.academicImportRow.update({
            where: { id: failed.id },
            data: { ...active, processingStartedAt, rowData: { ...failed.rowData, PRN: suffix + "R", email: emails[4] } },
        });
        await real.academicImportBatch.update({ where: { id: batchId }, data: { processingStartedAt } });
        await race(["recover", "recover", "retry"]);
        const recovered = await getBatch();
        assert.equal(recovered.status, "COMPLETED");
        assert.equal(recovered.successfulRows, 2);
        assert.equal(recovered.failedRows, 0);
        assert.equal(recovered.processingToken, null);
        assert.equal((await real.academicImportRow.findUnique({ where: { id: failed.id } })).attemptCount, 3);
        assert.equal(await real.student.count({ where: { user: { email: emails[4] } } }), 1);
    } finally {
        try {
            await real.academicImportRow.deleteMany({ where: { batch: { importedBy: { email: { in: emails.slice(0, 2) } } } } });
            await real.academicImportBatch.deleteMany({ where: { importedBy: { email: { in: emails.slice(0, 2) } } } });
            await real.student.deleteMany({ where: { user: { email: { in: emails.slice(2) } } } });
            await real.user.deleteMany({ where: { email: { in: emails } } });
            await real.department.deleteMany({ where: { code: departmentCode } });
        } finally {
            await real.$disconnect();
        }
    }
});
