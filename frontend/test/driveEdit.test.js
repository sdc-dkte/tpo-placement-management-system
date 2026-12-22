import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import process from "node:process";
import { driveDateInput, driveDatePayload } from "../src/utils/driveEdit.js";

test("editing another field preserves the exact original date and deadline", () => {
  for (const original of ["2027-02-15T04:30:27.123Z", "2027-02-10T11:30:42.456Z"]) {
    assert.equal(driveDatePayload(driveDateInput(original), original), original);
  }
  assert.equal(driveDateInput(null), "");
  assert.equal(driveDateInput("invalid"), "");
  assert.equal(driveDatePayload("", "2027-02-15T04:30:27.123Z"), null);
  assert.throws(() => driveDatePayload("invalid"), /valid date and time/);
});

test("changed local times convert correctly in Indian and daylight-saving timezones", () => {
  const moduleUrl = new URL("../src/utils/driveEdit.js", import.meta.url).href;
  for (const [timezone, input, expected] of [
    ["Asia/Kolkata", "2027-02-15T10:15", "2027-02-15T04:45:00.000Z"],
    ["America/New_York", "2027-02-15T10:15", "2027-02-15T15:15:00.000Z"],
    ["America/New_York", "2027-07-15T10:15", "2027-07-15T14:15:00.000Z"],
  ]) {
    const result = spawnSync(process.execPath, ["--input-type=module", "-e", `import { driveDatePayload } from ${JSON.stringify(moduleUrl)}; process.stdout.write(driveDatePayload(${JSON.stringify(input)}));`], { env: { ...process.env, TZ: timezone }, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, expected);
  }
});
