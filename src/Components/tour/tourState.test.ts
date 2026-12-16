import assert from "node:assert/strict";
import test from "node:test";
import {
  clampStep,
  cutoutPath,
  isOnScreen,
  parseSavedStep,
  guideSpot,
  GUIDE_GAP,
  scrollDeltaFor,
  shouldAutoStart,
  spotlightFrame,
  walkthroughDoneKey,
  walkthroughStepKey,
  wordCount,
} from "./tourState.ts";
import { WALKTHROUGH_STEPS } from "./walkthroughSteps.ts";

const WIN = { width: 390, height: 844 };

test("storage keys are per account and differ from the old product tour key", () => {
  assert.equal(walkthroughDoneKey("42"), "floracle_sprout_walkthrough_v1:42");
  assert.equal(walkthroughStepKey("42"), "floracle_sprout_walkthrough_step_v1:42");
  assert.notEqual(walkthroughDoneKey("42"), walkthroughDoneKey("43"));
  assert.notEqual(walkthroughDoneKey("42"), "floracle_product_tour_done_v1:42");
});

test("tour opens by itself only after onboarding on this phone and before it was finished", () => {
  assert.equal(shouldAutoStart({ onboardingDone: true, walkthroughDone: false }), true);
  assert.equal(shouldAutoStart({ onboardingDone: true, walkthroughDone: true }), false);
  assert.equal(shouldAutoStart({ onboardingDone: false, walkthroughDone: false }), false);
});

test("saved step is read back safely", () => {
  assert.equal(parseSavedStep(null, 11), 0);
  assert.equal(parseSavedStep("", 11), 0);
  assert.equal(parseSavedStep("4", 11), 4);
  assert.equal(parseSavedStep("99", 11), 10);
  assert.equal(parseSavedStep("-3", 11), 0);
  assert.equal(parseSavedStep("abc", 11), 0);
  assert.equal(clampStep(2.7, 11), 2);
});

test("only measured, on-screen targets count", () => {
  assert.equal(isOnScreen(null, WIN), false);
  assert.equal(isOnScreen({ x: 0, y: 0, width: 0, height: 0 }, WIN), false);
  assert.equal(isOnScreen({ x: 10, y: 900, width: 100, height: 40 }, WIN), false);
  assert.equal(isOnScreen({ x: 10, y: 100, width: 100, height: 40 }, WIN), true);
});

const SAFE = { top: 50, bottom: 810 };
const GX = { left: 10, right: 378 };

test("Sprout sits right next to the spot, on the side facing the middle", () => {
  // Spot near the top: guide just under it.
  const a = guideSpot({ x: 16, y: 100, width: 358, height: 120 }, 200, WIN, SAFE, GX);
  assert.equal(a.side, "below");
  assert.equal(a.top, 220 + GUIDE_GAP);
  // Spot near the bottom: guide just over it.
  const b = guideSpot({ x: 16, y: 600, width: 358, height: 100 }, 200, WIN, SAFE, GX);
  assert.equal(b.side, "above");
  assert.equal(b.top, 600 - GUIDE_GAP - 200);
  // Nothing to point at: middle of the screen.
  assert.equal(guideSpot(null, 200, WIN, SAFE, GX).side, "center");
});

test("Sprout switches sides when the preferred side is too small, and stays on screen", () => {
  // Top-half spot with too little room under it (a short usable band): goes above instead.
  const a = guideSpot({ x: 16, y: 300, width: 358, height: 100 }, 200, WIN, { top: 50, bottom: 600 }, GX);
  assert.equal(a.side, "above");
  // Neither side fits: the roomier side, clamped inside the safe band.
  const b = guideSpot({ x: 16, y: 200, width: 358, height: 400 }, 300, WIN, SAFE, GX);
  assert.ok(b.top >= SAFE.top && b.top + 300 <= SAFE.bottom);
});

test("arrow points at the spot's middle, Sprout moves right for spots on the right", () => {
  const right = guideSpot({ x: 300, y: 760, width: 60, height: 50 }, 200, WIN, SAFE, GX);
  assert.equal(right.arrowX, 330);
  assert.equal(right.sproutRight, true);
  const left = guideSpot({ x: 0, y: 100, width: 20, height: 50 }, 200, WIN, SAFE, GX);
  assert.equal(left.arrowX, GX.left + 28); // kept over the guide
  assert.equal(left.sproutRight, false);
});

test("spotlight is padded, kept on screen and capped in height", () => {
  const f = spotlightFrame({ x: 16, y: 200, width: 358, height: 120 }, WIN, 8);
  assert.deepEqual(f, { x: 8, y: 192, width: 374, height: 136 });
  const edge = spotlightFrame({ x: 0, y: 0, width: 390, height: 50 }, WIN, 8);
  assert.equal(edge.x, 4);
  assert.equal(edge.y, 4);
  assert.equal(edge.x + edge.width, 386);
  const tall = spotlightFrame({ x: 16, y: 100, width: 358, height: 2000 }, WIN, 8, 0.42);
  assert.ok(tall.height <= WIN.height * 0.42 + 0.001);
});

test("scrolls only when the target isn't already in view", () => {
  const view = { top: 60, bottom: 740 };
  assert.equal(scrollDeltaFor({ x: 0, y: 300, width: 100, height: 100 }, view, 150), 0);
  assert.equal(scrollDeltaFor({ x: 0, y: 900, width: 100, height: 100 }, view, 150), 750);
  assert.equal(scrollDeltaFor({ x: 0, y: 20, width: 100, height: 100 }, view, 150), -130);
});

test("cut-out path draws the screen and a rounded hole", () => {
  const d = cutoutPath(WIN, { x: 10, y: 20, width: 100, height: 50 }, 16);
  assert.ok(d.startsWith("M0 0H390V844H0Z"));
  assert.ok(d.includes("M26 20H94A16 16 0 0 1 110 36"));
  // Radius never exceeds half the hole's height.
  assert.ok(cutoutPath(WIN, { x: 0, y: 0, width: 100, height: 10 }, 40).includes("A5 5"));
});

test("walkthrough: 11 steps, unique ids, bubbles about 25 words or fewer", () => {
  assert.equal(WALKTHROUGH_STEPS.length, 11);
  const ids = new Set(WALKTHROUGH_STEPS.map((s) => s.id));
  assert.equal(ids.size, WALKTHROUGH_STEPS.length);
  for (const s of WALKTHROUGH_STEPS) {
    assert.ok(wordCount(s.text) <= 25, `${s.id}: ${wordCount(s.text)} words`);
    if (s.fallbackText) assert.ok(wordCount(s.fallbackText) <= 25, `${s.id} fallback`);
  }
  assert.equal(WALKTHROUGH_STEPS[0].tab, "dashboard");
  assert.equal(WALKTHROUGH_STEPS.at(-1)?.target, "settings.replay");
});
