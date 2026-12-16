// Pure helpers for the Sprout walkthrough: storage keys, when to start, and the geometry of the
// spotlight. No React Native imports, so Node can test them (tourState.test.ts).

export type Rect = { x: number; y: number; width: number; height: number };
export type Size = { width: number; height: number };

// Saved on this phone, one per account, so a second account on the same phone gets its own tour.
export const walkthroughDoneKey = (userId: string) => `floracle_sprout_walkthrough_v1:${userId}`;
export const walkthroughStepKey = (userId: string) => `floracle_sprout_walkthrough_step_v1:${userId}`;

// The tour opens by itself only for an account that went through signup on this phone (the
// onboarding flag is set there) and hasn't finished or skipped the tour. An older account
// signing in on a new phone has no onboarding flag, so it doesn't get the beginner tour.
export function shouldAutoStart(s: { onboardingDone: boolean; walkthroughDone: boolean }): boolean {
  return s.onboardingDone && !s.walkthroughDone;
}

export function clampStep(i: number, total: number): number {
  if (total <= 0 || !Number.isFinite(i)) return 0;
  return Math.min(Math.max(Math.trunc(i), 0), total - 1);
}

// A saved step ("3") back to a step number; anything unreadable starts from the beginning.
export function parseSavedStep(raw: string | null, total: number): number {
  if (raw == null || raw.trim() === "") return 0;
  return clampStep(Number(raw), total);
}

// A measured element counts only if it has a size and some of it is on screen.
export function isOnScreen(r: Rect | null | undefined, win: Size): r is Rect {
  if (!r || !(r.width > 0) || !(r.height > 0)) return false;
  return r.x < win.width && r.x + r.width > 0 && r.y < win.height && r.y + r.height > 0;
}

// Where Sprout and the bubble go, next to the spot being explained.
// side: "below" or "above" the spot, or "center" when there is nothing to point at.
// top: the guide's top edge, in screen points.
// arrowX / arrowY: the tip of the little arrow that points from the guide at the spot.
// sproutRight: Sprout stands on the right of the bubble when the spot is on the right.
export type GuideSpot = {
  side: "above" | "below" | "center";
  top: number;
  arrowX: number;
  arrowY: number;
  sproutRight: boolean;
};

export const GUIDE_GAP = 16; // space between the spot's ring and the guide (the arrow sits in it)

// guideH: the guide's measured height. safe: the usable band of the screen (inside the notch and
// the system bar). guideX: the guide's left and right edges, so the arrow stays over the guide.
export function guideSpot(
  frame: Rect | null,
  guideH: number,
  win: Size,
  safe: { top: number; bottom: number },
  guideX: { left: number; right: number },
): GuideSpot {
  const clampTop = (t: number) => Math.min(Math.max(t, safe.top), Math.max(safe.top, safe.bottom - guideH));
  if (!frame) {
    return { side: "center", top: clampTop((win.height - guideH) / 2), arrowX: 0, arrowY: 0, sproutRight: false };
  }
  const below = safe.bottom - (frame.y + frame.height + GUIDE_GAP); // room under the spot
  const above = frame.y - GUIDE_GAP - safe.top; // room over it
  const inTopHalf = frame.y + frame.height / 2 <= win.height / 2;
  // Prefer the side facing the middle of the screen; take the other if only it fits; if neither
  // fits, the roomier one.
  const preferBelow = inTopHalf;
  const fitsPreferred = (preferBelow ? below : above) >= guideH;
  const fitsOther = (preferBelow ? above : below) >= guideH;
  const goBelow = fitsPreferred ? preferBelow : fitsOther ? !preferBelow : below >= above;

  const top = clampTop(goBelow ? frame.y + frame.height + GUIDE_GAP : frame.y - GUIDE_GAP - guideH);
  const cx = frame.x + frame.width / 2;
  const arrowX = Math.min(Math.max(cx, guideX.left + 28), guideX.right - 28);
  return {
    side: goBelow ? "below" : "above",
    top,
    arrowX,
    arrowY: goBelow ? frame.y + frame.height + 2 : frame.y - 2,
    sproutRight: cx > win.width * 0.6,
  };
}

// The cut-out around a target: a little padding, kept on screen, and no taller than part of the
// screen, so a long section (like Zones) still leaves room for Sprout and the bubble.
export function spotlightFrame(r: Rect, win: Size, pad = 8, maxHeightShare = 0.42): Rect {
  const edge = 4;
  const x = Math.max(r.x - pad, edge);
  const y = Math.max(r.y - pad, edge);
  const right = Math.min(r.x + r.width + pad, win.width - edge);
  const bottom = Math.min(r.y + r.height + pad, win.height - edge, y + win.height * maxHeightShare);
  return { x, y, width: Math.max(right - x, 0), height: Math.max(bottom - y, 0) };
}

// How far to scroll so a target is in view: 0 if it already fits between `top` and `bottom`,
// otherwise enough to bring its top edge to `aim`.
export function scrollDeltaFor(r: Rect, view: { top: number; bottom: number }, aim: number): number {
  if (r.y >= view.top && r.y + r.height <= view.bottom) return 0;
  return Math.round(r.y - aim);
}

// SVG path: the whole screen with a rounded hole. Drawn with fillRule="evenodd", so the hole
// stays clear and everything else is dimmed. Drawn once per spot, never animated (redrawing a
// full-screen SVG every frame is what made the first animated version stutter on Android).
export function cutoutPath(win: Size, f: Rect, radius: number): string {
  const r = Math.max(0, Math.min(radius, f.width / 2, f.height / 2));
  const { x, y, width: w, height: h } = f;
  return (
    `M0 0H${win.width}V${win.height}H0Z` +
    `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}` +
    `V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}` +
    `H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}` +
    `V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
  );
}

export const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
