import test from "node:test";
import assert from "node:assert/strict";
import { recordSelectionBatches } from "../src/utils/selectionImport.js";

test("235 students and different CTCs produce bounded requests with individual results", async () => {
  const entries = Array.from({ length: 235 }, (_, i) => ({ prn: `26CS${i}`, packageLPA: i < 230 ? 10 : 12 }));
  const calls = [];
  const summary = await recordSelectionBatches(entries, async batch => {
    calls.push(batch);
    return { data: { results: batch.prns.map(prn => ({ prn, status: "SUCCESS" })) } };
  });
  assert.deepEqual(calls.map(b => [b.prns.length, b.packageLPA]), [[100, 10], [100, 10], [30, 10], [5, 12]]);
  assert.equal(summary.successful, 235);
  assert.equal(new Set(summary.results.map(r => r.prn)).size, 235);
});

test("a lost response keeps prior successes and marks uncertain writes without automatic retry", async () => {
  let calls = 0;
  const summary = await recordSelectionBatches(Array.from({ length: 235 }, (_, i) => ({ prn: `P${i}`, packageLPA: 10 })), async batch => {
    if (++calls === 2) throw new Error("Connection lost");
    return { data: { results: batch.prns.map(prn => ({ prn, status: "SUCCESS" })) } };
  });
  assert.equal(calls, 2);
  assert.equal(summary.successful, 100);
  assert.equal(summary.unresolved, 135);
  assert.equal(summary.results.filter(r => r.status === "UNKNOWN").length, 100);
  assert.equal(summary.results.filter(r => r.status === "PENDING").length, 35);
  assert.equal(summary.failed, 0);
});

test("partial results retain backend reasons and invalid CTC prevents all submissions", async () => {
  const results = [{ prn: "A", status: "SUCCESS" }, { prn: "B", status: "FAILED", reasons: ["CGPA below cutoff"] }, { prn: "C", status: "SKIPPED" }];
  const summary = await recordSelectionBatches(["A", "B", "C"].map(prn => ({ prn, packageLPA: 10 })), async () => ({ data: { results } }));
  assert.equal(summary.successful, 1); assert.equal(summary.failed, 1); assert.equal(summary.skipped, 1);
  assert.deepEqual(summary.results[1].reasons, ["CGPA below cutoff"]);
  let calls = 0;
  await assert.rejects(recordSelectionBatches([{ prn: "A", packageLPA: 10 }, { prn: "B", packageLPA: 0 }], () => { calls++; }), /positive/);
  assert.equal(calls, 0);
});
