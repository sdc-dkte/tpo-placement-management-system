const ExcelJS = require("exceljs");
const { parse } = require("csv-parse/sync");
const { extname } = require("node:path");

const headers = [
    "PRN", "name", "email", "departmentCode", "graduationYear",
    "academicPathway", "CGPA", "tenthPercentage", "twelfthPercentage",
    "diplomaPercentage", "activeBacklogs",
];

async function readImportFile(file) {
    if (!file) throw new Error("Upload a CSV or Excel file in the 'file' field.");

    const format = getImportFormat(file.originalname);
    if (!format) throw new Error("Only .csv and .xlsx files are allowed.");

    let fileHeaders;
    let records;
    if (format === "xlsx") {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(file.buffer);
        const sheet = workbook.worksheets[0];
        if (!sheet) throw new Error("The Excel workbook has no worksheets.");
        fileHeaders = sheet.getRow(1).values.slice(1).map((value) => String(value ?? "").trim());
        records = [];
        sheet.eachRow((row, rowNumber) => {
            if (rowNumber === 1) return;
            const record = {};
            fileHeaders.forEach((header, index) => {
                if (!headers.includes(header)) return;
                const cell = row.getCell(index + 1);
                if ([ExcelJS.ValueType.Error, ExcelJS.ValueType.Boolean, ExcelJS.ValueType.Date,
                    ExcelJS.ValueType.Formula].includes(cell.type)) {
                    record.invalidCell = header;
                    return;
                }
                const isPercentage = header.endsWith("Percentage") && cell.numFmt?.includes("%");
                const value = typeof cell.value === "number"
                    ? String(isPercentage ? Number((cell.value * 100).toPrecision(15)) : cell.value)
                    : cell.text;
                record[header] = value.trim();
            });
            records.push({ record, rowNumber });
        });
    } else {
        let previousEnd = 0;
        let nextLine = 1;
        records = parse(file.buffer, {
            columns: (columns) => {
                fileHeaders = columns;
                return columns.map((name) => headers.includes(name) ? name : false);
            },
            skip_empty_lines: true,
            trim: true,
            bom: true,
            info: true,
            raw: true,
        }).map(({ record, raw, info }) => {
            // The parser reports the byte offset after the record delimiter.
            // Count physical line breaks in the source, then subtract breaks within the record.
            const source = file.buffer.subarray(previousEnd, info.bytes).toString("utf8");
            const recordEnd = nextLine + countLineBreaks(source.replace(/(?:\r\n|\r|\n)$/, ""));
            const rowNumber = recordEnd - countLineBreaks(raw.trim());
            nextLine += countLineBreaks(source);
            previousEnd = info.bytes;
            return { record, rowNumber };
        });
    }

    const missingHeaders = headers.filter((header) => !fileHeaders?.includes(header));
    if (missingHeaders.length) {
        throw Object.assign(new Error("Import file is missing required columns."), { missingHeaders });
    }
    const namedColumns = fileHeaders.filter(Boolean);
    if (new Set(namedColumns).size !== namedColumns.length) {
        throw new Error("Import file contains duplicate column names.");
    }
    if (!records.length) throw new Error("The import file has no data rows.");
    return records;
}

async function downloadTemplate(req, res, next) {
    try {
        const format = req.query.format ?? "csv";
        if (format === "csv") {
            return res.attachment("student-import-template.csv").send(headers.join(",") + "\r\n");
        }
        if (format === "xlsx") {
            const workbook = new ExcelJS.Workbook();
            const sheet = workbook.addWorksheet("Students");
            sheet.addRow(headers);
            sheet.getColumn(1).numFmt = "@";
            const buffer = await workbook.xlsx.writeBuffer();
            return res.attachment("student-import-template.xlsx").send(Buffer.from(buffer));
        }
        return res.status(400).json({ success: false, message: "format must be csv or xlsx." });
    } catch (error) {
        return next(error);
    }
}

function countLineBreaks(text) {
    return (text.match(/\r\n|\r|\n/g) ?? []).length;
}

function getImportFormat(filename) {
    const extension = extname(filename).toLowerCase();
    if (extension === ".csv" || extension === ".xlsx") return extension.slice(1);
}

module.exports = { readImportFile, downloadTemplate, getImportFormat };
