import test from "node:test";
import assert from "node:assert/strict";
import { checkEligibility } from "../src/utils/eligibilityChecks.js";

test("a failed eligibility check preserves other cards and respects concurrency", async () => {
  const results = new Map();
  let running = 0, maximum = 0;
  await checkEligibility(Array.from({ length: 13 }, (_, i) => i), async id => {
    running++; maximum = Math.max(maximum, running);
    await new Promise(resolve => setTimeout(resolve, 1));
    running--;
    if (id === 2) throw new Error("Unavailable");
    return { data: { isEligible: id % 2 === 0 } };
  }, (id, result) => results.set(id, result));
  assert.equal(results.size, 13);
  assert.equal(results.get(2).status, "error");
  assert.equal(results.get(12).data.isEligible, true);
  assert.ok(maximum <= 5);
});

test("stale requests cannot publish after navigating away", async () => {
  let active = true;
  const results = [];
  await checkEligibility([1, 2, 3, 4, 5, 6], async () => {
    active = false;
    return { data: { isEligible: true } };
  }, result => results.push(result), () => active);
  assert.deepEqual(results, []);
});
