import test from "node:test";
import assert from "node:assert/strict";
import { parseSelectionPrns, parsePrnUpload, selectionPreviewKey, validateSelectionPreview, readySelectionEntries } from "../src/utils/selectionPreview.js";

const request = { driveId: 2, packageLPA: 9, prns: ["99TST817", "24UIT123", "24UAM001", "99TST817"] };
const response = () => ({
  driveId: 2, packageLPA: 9, summary: { total: 4, ready: 1, blocked: 1, skipped: 2 },
  results: [
    { prn: "99TST817", outcome: "READY", reason: "ELIGIBLE", message: "Eligible" },
    { prn: "24UIT123", outcome: "SKIPPED", reason: "ALREADY_SELECTED_SAME_DRIVE", message: "Already selected" },
    { prn: "24UAM001", outcome: "BLOCKED", reason: "NOT_ELIGIBLE", message: "Not eligible", reasons: ["CGPA below minimum"] },
    { prn: "99TST817", outcome: "SKIPPED", reason: "DUPLICATE_IN_REQUEST", message: "Duplicate" },
  ],
});
test("PRN parsing normalizes input and preserves duplicates for server classification", () => {
  assert.deepEqual(parseSelectionPrns(' 99tst817,24uit123;99TST817 '), ["99TST817", "24UIT123", "99TST817"]);
  assert.deepEqual(parsePrnUpload('\uFEFFPRN\n"99tst817"\n"24uit123"'), ["99TST817", "24UIT123"]);
});
test("mixed preview outcomes retain detailed reasons and only READY entries can be saved", () => {
  const data = response();
  assert.equal(validateSelectionPreview(data, request), data);
  assert.deepEqual(readySelectionEntries(data, request), [{ prn: "99TST817", packageLPA: 9 }]);
  assert.deepEqual(data.results[2].reasons, ["CGPA below minimum"]);
});
test("drive, package, PRN order and duplicate changes invalidate the preview", () => {
  const key = selectionPreviewKey(request);
  for (const changed of [
    { ...request, driveId: 3 }, { ...request, packageLPA: 12 },
    { ...request, prns: request.prns.slice(1) }, { ...request, prns: [...request.prns].reverse() },
  ]) assert.notEqual(selectionPreviewKey(changed), key);
  assert.equal(selectionPreviewKey({ ...request, driveId: "2", packageLPA: "9.00" }), key);
});
test("mismatched or incomplete responses cannot enable saving", () => {
  for (const change of [
    data => { data.driveId = 3; }, data => { data.packageLPA = 12; },
    data => { data.results.pop(); }, data => { data.summary.ready = 3; },
    data => { data.results[0].prn = "99TST999"; }, data => { data.results[0].outcome = "SUCCESS"; },
    data => { data.results[0].reason = "NOT_ELIGIBLE"; }, data => { data.results[2].reasons = "Invalid shape"; },
  ]) {
    const data = response(); change(data);
    assert.throws(() => readySelectionEntries(data, request), /preview response/);
  }
});
test("duplicate READY rows are rejected rather than saved twice", () => {
  const data = response();
  data.results[3] = { ...data.results[0] };
  data.summary = { total: 4, ready: 2, blocked: 1, skipped: 1 };
  assert.throws(() => validateSelectionPreview(data, request), /preview response/);
});

test("empty or oversized batches and invalid packages cannot be saved", () => {
  for (const changed of [
    { ...request, prns: [] }, { ...request, prns: Array(101).fill("99TST817") },
    { ...request, packageLPA: 0 }, { ...request, packageLPA: "NaN" },
  ]) assert.throws(() => readySelectionEntries(response(), changed), /preview response/);
});
