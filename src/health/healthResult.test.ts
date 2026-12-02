/// <reference types="node" />
// Run with:  node --test src/health/healthResult.test.ts
// (Node 23.6+ runs TypeScript directly; no test packages needed.)
// Uses the real saved answer in __fixtures__ and small edited copies of it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { HealthResponse } from "./healthTypes.ts";
import {
  capitalizeFirst,
  daysAgo,
  entryFromScreen,
  healthResultToScreen,
  homeStatus,
  LOW_CONFIDENCE,
  sensorLines,
} from "./healthResult.ts";

const REAL: HealthResponse = JSON.parse(
  readFileSync(new URL("../../__fixtures__/health_real_response.json", import.meta.url), "utf8"),
);
const copy = (): HealthResponse => structuredClone(REAL);
const top = (r: HealthResponse) => r.result.disease!.suggestions![0];

test("the real answer is an issue: Rust at 72%", () => {
  const s = healthResultToScreen(REAL);
  assert.equal(s.kind, "issue");
  if (s.kind !== "issue") return;
  assert.equal(s.title, "Rust");
  assert.equal(s.confidence, 72);
  assert.equal(s.url, "https://en.wikipedia.org/wiki/Rust_(fungus)");
  assert.ok(s.description?.startsWith("Rust is a group of fungal diseases"));
  assert.equal(s.severity, null, "no is_harmful in the answer, so no chip");
  assert.deepEqual(s.others, [], "only one suggestion, so no other possibilities");
});

test("What to do is the first 3 biological steps, first letter capitalized, otherwise as-is", () => {
  const s = healthResultToScreen(REAL);
  if (s.kind !== "issue") return assert.fail("expected an issue");
  const bio = top(REAL).details!.treatment!.biological!;
  assert.equal(s.whatToDo.length, 3);
  s.whatToDo.forEach((line, i) => {
    assert.equal(line, bio[i].charAt(0).toUpperCase() + bio[i].slice(1));
  });
  assert.equal(s.plan.biological.length, bio.length);
  assert.equal(s.plan.prevention.length, top(REAL).details!.treatment!.prevention!.length);
  assert.equal(s.plan.chemical.length, top(REAL).details!.treatment!.chemical!.length);
});

test("text with Kindwise's missing spaces is not fixed", () => {
  assert.equal(capitalizeFirst("water less.Then wait"), "Water less.Then wait");
});

test("healthy: is_healthy.binary true", () => {
  const r = copy();
  r.result.is_healthy = { binary: true, probability: 0.93, threshold: 0.5 };
  assert.deepEqual(healthResultToScreen(r), { kind: "healthy" });
});

test("no plant: is_plant.binary false wins over everything", () => {
  const r = copy();
  r.result.is_plant = { binary: false, probability: 0.02, threshold: 0.5 };
  r.result.is_healthy = { binary: true };
  assert.deepEqual(healthResultToScreen(r), { kind: "no_plant" });
});

test("a missing is_plant is not 'no plant'", () => {
  const r = copy();
  delete r.result.is_plant;
  assert.equal(healthResultToScreen(r).kind, "issue");
});

test("empty suggestions: not sure", () => {
  const r = copy();
  r.result.disease!.suggestions = [];
  assert.deepEqual(healthResultToScreen(r), { kind: "unsure", question: null });
});

test("no disease block at all: not sure", () => {
  const r = copy();
  delete r.result.disease;
  assert.deepEqual(healthResultToScreen(r), { kind: "unsure", question: null });
});

test("low probability: not sure, with the follow-up question's text", () => {
  const r = copy();
  top(r).probability = LOW_CONFIDENCE - 0.01;
  r.result.disease!.question = { text: "Are the spots raised and powdery?" };
  assert.deepEqual(healthResultToScreen(r), {
    kind: "unsure",
    question: "Are the spots raised and powdery?",
  });
});

test("exactly LOW_CONFIDENCE is trusted", () => {
  const r = copy();
  top(r).probability = LOW_CONFIDENCE;
  assert.equal(healthResultToScreen(r).kind, "issue");
});

test("two suggestions: one other possibility", () => {
  const r = copy();
  r.result.disease!.suggestions!.push({
    id: "x",
    name: "Erysiphales",
    probability: 0.18,
    details: { local_name: "Powdery mildew" },
  });
  const s = healthResultToScreen(r);
  if (s.kind !== "issue") return assert.fail("expected an issue");
  assert.deepEqual(s.others, [{ name: "Powdery mildew", confidence: 18 }]);
});

test("title falls back to the scientific name", () => {
  const r = copy();
  delete top(r).details!.local_name;
  const s = healthResultToScreen(r);
  assert.equal(s.kind === "issue" && s.title, "Pucciniales");
});

test("severity only from is_harmful", () => {
  const r = copy();
  top(r).details!.is_harmful = true;
  assert.equal((healthResultToScreen(r) as { severity: unknown }).severity, "needs_attention");
  top(r).details!.is_harmful = false;
  assert.equal((healthResultToScreen(r) as { severity: unknown }).severity, "low_concern");
});

test("history entry keeps the plan for an issue only", () => {
  const issue = entryFromScreen(healthResultToScreen(REAL), "file:///a.jpg", "k1");
  assert.equal(issue.kind, "issue");
  assert.equal(issue.title, "Rust");
  assert.ok(issue.plan && issue.plan.biological.length > 0);
  const healthy = entryFromScreen({ kind: "healthy" }, "file:///b.jpg", "k2");
  assert.deepEqual(healthy, { kind: "healthy", photoUri: "file:///b.jpg", photoKey: "k2" });
});

test("home status: newest verdict decides, unsure still counts as last checked", () => {
  const day = 86400000;
  assert.deepEqual(homeStatus([]), { status: "none", issue: null, lastAt: null });
  const entries = [
    { kind: "issue" as const, title: "Rust", at: 2 * day },
    { kind: "healthy" as const, at: 1 * day },
    { kind: "unsure" as const, at: 3 * day },
  ];
  assert.deepEqual(homeStatus(entries), { status: "attention", issue: "Rust", lastAt: 3 * day });
});

test("days ago", () => {
  const now = new Date(2026, 11, 10, 9).getTime();
  assert.equal(daysAgo(new Date(2026, 11, 10, 1).getTime(), now), "today");
  assert.equal(daysAgo(new Date(2026, 11, 9, 23).getTime(), now), "yesterday");
  assert.equal(daysAgo(new Date(2026, 11, 7, 12).getTime(), now), "3 days ago");
});

test("sensor lines: only readings with a live value and an ideal range", () => {
  const ideal = {
    min_soil_moist: 40,
    max_soil_moist: 60,
    min_temp: 18,
    max_temp: 24,
    min_light_lux: 1000,
    max_light_lux: 5000,
  };
  const out = sensorLines({ soil: 72, temp: 20, lux: null }, ideal, "F");
  assert.deepEqual(
    out.map((l) => [l.key, l.status, l.text]),
    [
      ["soil", "high", "Soil moisture 72%, above its ideal 40–60%"],
      ["temp", "ok", "Temperature 68°F, inside its ideal 64–75°F"],
    ],
  );
  assert.equal(sensorLines({ soil: 30, temp: null, lux: 300 }, { min_soil_moist: 40 }, "C").length, 0);
  assert.equal(sensorLines({ soil: 30, temp: null, lux: 300 }, ideal, "C")[1].text, "Light 300 lux, below its ideal 1.0k–5.0k lux");
  assert.deepEqual(sensorLines(null, ideal, "F"), []);
});
