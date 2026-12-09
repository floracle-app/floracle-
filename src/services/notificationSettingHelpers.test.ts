/// <reference types="node" />
// Run with:  node --test src/services/notificationSettingHelpers.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  alertsEnabledForNudge,
  formatNudgeTime,
  nextNudgeTime,
} from "./notificationSettingHelpers.ts";

test("formatNudgeTime handles loading, off, and known schedules", () => {
  assert.equal(formatNudgeTime(null, null), "…");
  assert.equal(formatNudgeTime("morning", false), "Off");
  assert.equal(formatNudgeTime("never", true), "Off");
  assert.equal(formatNudgeTime("morning", true), "Morning");
  assert.equal(formatNudgeTime("evening", true), "Evening");
  assert.equal(formatNudgeTime("only_problems", true), "Problems only");
  assert.equal(formatNudgeTime(null, true), "Daily");
});

test("nextNudgeTime cycles cleanly and alertsEnabledForNudge matches backend rules", () => {
  assert.equal(nextNudgeTime(null), "morning");
  assert.equal(nextNudgeTime("morning"), "evening");
  assert.equal(nextNudgeTime("evening"), "only_problems");
  assert.equal(nextNudgeTime("only_problems"), "never");
  assert.equal(nextNudgeTime("never"), "morning");

  assert.equal(alertsEnabledForNudge("morning"), true);
  assert.equal(alertsEnabledForNudge("only_problems"), true);
  assert.equal(alertsEnabledForNudge("never"), false);
});
