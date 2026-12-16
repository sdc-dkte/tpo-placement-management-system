import test from "node:test";
import assert from "node:assert/strict";
import { reviewSelectionRoster } from "../src/utils/selectionReview.js";

const roster = [
  { PRN: "26CS001", name: "Eligible student", isEligible: true, isPlaced: false },
  { PRN: "26CS002", name: "Low CGPA", isEligible: false, isPlaced: false, reasons: ["CGPA below cutoff"] },
  { PRN: "26CS003", name: "Placed student", isEligible: true, isPlaced: true },
];
test("advisory review uses actual roster reasons and never unlocks an existing placement", () => {
  const result = reviewSelectionRoster(["26CS001", "26CS002", "26CS003", "26CS999", "bad"], roster, []);
  assert.deepEqual(result.map(r => r.status), ["READY", "BLOCKED", "BLOCKED", "BLOCKED", "BLOCKED"]);
  assert.match(result[0].message, /Server validation/);
  assert.equal(result[1].message, "CGPA below cutoff");
  assert.match(result[2].message, /official selection/);
  assert.match(result[3].message, /Not found/);
});
test("latest selections resolve uncertain retries without another write; pasted PRNs are normalized", () => {
  const result = reviewSelectionRoster([" 26cs001 ", "26CS001"], roster, [{ PRN: "26CS001", studentName: "Eligible student" }]);
  assert.equal(result.length, 1);
  assert.equal(result[0].status, "RECORDED");
  assert.equal(result[0].name, "Eligible student");
});
