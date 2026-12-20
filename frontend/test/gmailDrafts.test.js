import test from "node:test";
import assert from "node:assert/strict";
import { prepareGmailDrafts, gmailComposeUrl, MAX_COMPOSE_URL_LENGTH } from "../src/utils/gmailDrafts.js";
const common = { sender: "tpo@college.edu", subject: "Drive: {{company}}", body: "Dear students,\n{{role}} at {{venue}} & bring ID", values: { company: "Company & Co", role: "Engineer", venue: "Hall #1" } };
const students = count => Array.from({ length: count }, (_, i) => ({ PRN: `P${i}`, name: `Student ${i}`, email: `s${i}@college.edu` }));

test("235 students form 100/100/35 BCC batches with the rendered template", () => {
  const result = prepareGmailDrafts({ ...common, students: students(235) });
  assert.deepEqual(result.batches.map(b => b.recipients.length), [100, 100, 35]);
  assert.equal(result.recipientCount, 235);
  for (const batch of result.batches) {
    const url = new URL(batch.url);
    assert.equal(url.origin, "https://mail.google.com");
    assert.equal(url.searchParams.get("to"), common.sender);
    assert.equal(url.searchParams.get("authuser"), common.sender);
    assert.equal(url.searchParams.get("bcc"), batch.recipients.join(","));
    assert.equal(url.searchParams.get("su"), "Drive: Company & Co");
    assert.equal(url.searchParams.get("body"), "Dear students,\nEngineer at Hall #1 & bring ID");
  }
});

test("invalid addresses and header injection are excluded; emails are deduplicated", () => {
  const result = prepareGmailDrafts({ ...common, students: [
    ...students(1), { PRN: "dup", email: "S0@COLLEGE.EDU" }, { PRN: "missing" }, { PRN: "inject", email: "ok@college.edu\r\nBcc: x@evil.com" }, { PRN: "comma", email: "one@college.edu,two@college.edu" },
  ] });
  assert.equal(result.duplicates, 1); assert.equal(result.invalid.length, 3);
  assert.equal(result.recipientCount, 1);
  assert.throws(() => gmailComposeUrl({ sender: "bad\r\nBcc: x@y.com", recipients: ["x@y.com"], subject: "Hi", body: "Hi" }), /account/);
  assert.throws(() => gmailComposeUrl({ sender: common.sender, recipients: ["x@y.com"], subject: "Hi\r\nBcc: z@evil.com", body: "Hi" }), /one line/);
});

test("unknown and personal placeholders are blocked rather than sent literally to the batch", () => {
  for (const body of ["Dear {{student_name}}", "PRN {{prn}}", "{{missing}}"])
    assert.throws(() => prepareGmailDrafts({ ...common, body, students: students(1) }), /Unsupported placeholder/);
});

test("URL-size batching never truncates a template or recipient list", () => {
  const result = prepareGmailDrafts({ ...common, body: "Long message ".repeat(250), students: students(235) });
  assert.equal(result.batches.flatMap(b => b.recipients).length, 235);
  assert.ok(result.batches.every(b => b.url.length <= MAX_COMPOSE_URL_LENGTH && b.recipients.length <= 100));
  assert.throws(() => prepareGmailDrafts({ ...common, body: "x".repeat(8000), students: students(1) }), /too long/);
});
