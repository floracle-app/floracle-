import assert from "node:assert/strict";
import test from "node:test";
import {
  formatUnitsSummary,
  nextTempUnit,
  validatePasswordChange,
} from "./userAccountHelpers.ts";

test("nextTempUnit toggles F and C", () => {
  assert.equal(nextTempUnit("F"), "C");
  assert.equal(nextTempUnit("C"), "F");
});

test("formatUnitsSummary renders clean labels", () => {
  assert.equal(formatUnitsSummary("F", "in"), "°F / in");
  assert.equal(formatUnitsSummary("C", "cm"), "°C / cm");
});

test("validatePasswordChange checks length, confirmation, and difference", () => {
  assert.equal(validatePasswordChange("old12345", "short", "short"), "New password must be at least 8 characters.");
  assert.equal(validatePasswordChange("old12345", "newpassword1", "mismatch"), "New passwords do not match.");
  assert.equal(
    validatePasswordChange("samepass1", "samepass1", "samepass1"),
    "Choose a different password from your current one.",
  );
  assert.equal(validatePasswordChange("oldpass1", "newpassword1", "newpassword1"), null);
  assert.equal(validatePasswordChange("", "newpassword1", "newpassword1"), null);
});
