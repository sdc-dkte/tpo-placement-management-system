const ExcelJS = require("exceljs");
const { parse } = require("csv-parse/sync");

const headers = [
    "PRN", "name", "email", "departmentCode", "graduationYear",
    "academicPathway", "CGPA", "tenthPercentage", "twelfthPercentage",
    "diplomaPercentage", "activeBacklogs",
];

async function readImportFile(file) {
    if (!file) throw new Error("Upload a CSV or Excel file in the 'file' field.");

    let fileHeaders;
    let records;
    if (file.originalname.toLowerCase().endsWith(".xlsx")) {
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
        records = parse(file.buffer, {
            columns: (columns) => {
                fileHeaders = columns;
                return columns.map((name) => headers.includes(name) ? name : false);
            },
            skip_empty_lines: true,
            trim: true,
            bom: true,
        }).map((record, index) => ({ record, rowNumber: index + 1 }));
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

module.exports = { readImportFile, downloadTemplate };
