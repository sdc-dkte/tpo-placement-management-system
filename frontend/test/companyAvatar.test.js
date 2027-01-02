import test from "node:test";
import assert from "node:assert/strict";
import { COMPANY_AVATAR_TONES, getCompanyInitials, getCompanyTone } from "../src/utils/companyAvatar.js";

test("derives clean initials from multi-word, legal-suffixed, and acronym names", () => {
  assert.equal(getCompanyInitials("Tata Consultancy Services"), "TC");
  assert.equal(getCompanyInitials("Persistent Systems"), "PS");
  assert.equal(getCompanyInitials("Larsen & Toubro"), "LT");
  assert.equal(getCompanyInitials("L&T Technology Services"), "LT");
  assert.equal(getCompanyInitials("The Goldman Sachs Group"), "GS");
  assert.equal(getCompanyInitials("Infosys Limited"), "IN");
  assert.equal(getCompanyInitials("Infosys Pvt. Ltd."), "IN");
  assert.equal(getCompanyInitials("NVIDIA"), "NV");
  assert.equal(getCompanyInitials("Accenture plc"), "AC");
  assert.equal(getCompanyInitials("Cognizant (CTS)"), "CO");
  assert.equal(getCompanyInitials("Dr. Reddy's Laboratories"), "DR");
  assert.equal(getCompanyInitials("J.P. Morgan"), "JM");
  assert.equal(getCompanyInitials("TCS"), "TCS");
  assert.equal(getCompanyInitials("IBM"), "IBM");
  assert.equal(getCompanyInitials("3M"), "3M");
  assert.equal(getCompanyInitials("A"), "A");
  assert.equal(getCompanyInitials("   "), "CO");
  assert.equal(getCompanyInitials(""), "CO");
});

test("assigns deterministic tones from the curated palette", () => {
  const first = getCompanyTone("Persistent Systems");
  const second = getCompanyTone("  persistent systems  ");
  assert.equal(first, second);
  assert.ok(COMPANY_AVATAR_TONES.includes(first));

  const sampleNames = [
    "TCS",
    "Infosys",
    "Wipro",
    "NVIDIA",
    "Accenture",
    "Persistent Systems",
    "Goldman Sachs",
    "Larsen & Toubro",
    "Capgemini",
    "Tech Mahindra",
    "Tata Motors",
    "Tata Steel",
  ];
  const uniqueTones = new Set(sampleNames.map(getCompanyTone));
  assert.ok(uniqueTones.size >= 6);
});
