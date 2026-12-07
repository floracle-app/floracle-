// Reads a health check answer and decides what to show. Pure functions only: no React
// Native imports, so `node --test` can run src/health/healthResult.test.ts directly.
import type { HealthResponse, HealthSuggestion } from "./healthTypes";
import type { HealthEntry, HealthEntryKind, HealthPlan } from "./healthStore";

// Below this, the top suggestion is not trusted and the "Not sure" screen is shown.
export const LOW_CONFIDENCE = 0.4;
// How many steps "What to do" shows before "See full plan".
export const WHAT_TO_DO_STEPS = 3;

export type Severity = "needs_attention" | "low_concern";

export type HealthScreen =
  | { kind: "no_plant" }
  | { kind: "healthy" }
  | { kind: "unsure"; question: string | null }
  | {
      kind: "issue";
      title: string; // "Rust"
      confidence: number; // 0..100, rounded
      description: string | null;
      url: string | null; // "Learn more"
      severity: Severity | null; // only when the answer says so
      whatToDo: string[]; // the first steps of the biological treatment
      plan: HealthPlan;
      others: { name: string; confidence: number }[]; // empty unless there is more than one suggestion
    };

// Capitalizes the first letter and leaves everything else exactly as Kindwise wrote it.
export const capitalizeFirst = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

const percent = (p: number | undefined) => Math.round((p ?? 0) * 100);

const titleOf = (s: HealthSuggestion) =>
  capitalizeFirst(s.details?.local_name?.trim() || s.name?.trim() || "Unknown issue");

const lines = (list: string[] | undefined) =>
  (list ?? []).filter((l) => typeof l === "string" && l.trim()).map(capitalizeFirst);

export function healthResultToScreen(
  res: HealthResponse,
  lowConfidence: number = LOW_CONFIDENCE,
): HealthScreen {
  const r = res.result ?? {};

  if (r.is_plant && r.is_plant.binary === false) return { kind: "no_plant" };
  if (r.is_healthy?.binary === true) return { kind: "healthy" };

  const suggestions = r.disease?.suggestions ?? [];
  const top = suggestions[0];
  if (!top || (top.probability ?? 0) < lowConfidence) {
    const q = r.disease?.question;
    return { kind: "unsure", question: q?.text?.trim() || null };
  }

  const d = top.details ?? {};
  // TODO: Kindwise only sometimes sends details.is_harmful. Severity is never guessed from
  // the confidence, so with no is_harmful there is no chip.
  const severity: Severity | null =
    d.is_harmful === true ? "needs_attention" : d.is_harmful === false ? "low_concern" : null;
  const biological = lines(d.treatment?.biological);

  return {
    kind: "issue",
    title: titleOf(top),
    confidence: percent(top.probability),
    description: d.description?.trim() || null,
    url: d.url?.trim() || null,
    severity,
    whatToDo: biological.slice(0, WHAT_TO_DO_STEPS),
    plan: {
      biological,
      prevention: lines(d.treatment?.prevention),
      chemical: lines(d.treatment?.chemical),
    },
    others:
      suggestions.length > 1
        ? suggestions.slice(1).map((s) => ({ name: titleOf(s), confidence: percent(s.probability) }))
        : [],
  };
}

// What a check is saved as in the history.
export function entryFromScreen(
  screen: HealthScreen,
  photoUri: string,
  photoKey: string,
): Omit<HealthEntry, "id" | "at"> {
  const kind: HealthEntryKind = screen.kind;
  if (screen.kind === "issue") {
    return {
      kind,
      photoUri,
      photoKey,
      title: screen.title,
      confidence: screen.confidence,
      plan: screen.plan,
    };
  }
  return { kind, photoUri, photoKey };
}

// A history entry's name in the timeline.
export function entryLabel(e: Pick<HealthEntry, "kind" | "title">): string {
  switch (e.kind) {
    case "issue":
      return e.title ?? "Issue found";
    case "healthy":
      return "Looked healthy";
    case "unsure":
      return "Not sure";
    case "no_plant":
      return "No plant found";
  }
}

// ── Health home ───────────────────────────────────────────────────────────────

export type HomeStatus = {
  status: "good" | "attention" | "none";
  issue: string | null; // the issue's name when status is "attention"
  lastAt: number | null; // the newest check of any kind
};

// The newest check that gave a verdict decides the status. "Not sure" and "No plant found"
// checks still count for "Last checked".
export function homeStatus(entries: Pick<HealthEntry, "kind" | "title" | "at">[]): HomeStatus {
  const newest = [...entries].sort((a, b) => b.at - a.at);
  const verdict = newest.find((e) => e.kind === "healthy" || e.kind === "issue");
  return {
    status: !verdict ? "none" : verdict.kind === "healthy" ? "good" : "attention",
    issue: verdict?.kind === "issue" ? verdict.title ?? null : null,
    lastAt: newest[0]?.at ?? null,
  };
}

// "today", "yesterday", "3 days ago", by calendar day.
export function daysAgo(at: number, now: number = Date.now()): string {
  const day = (t: number) => {
    const d = new Date(t);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
  };
  const n = Math.max(0, Math.round(day(now) - day(at)));
  return n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`;
}

// ── Sensor lines for "Why we think so" ────────────────────────────────────────

export type LiveValues = { soil: number | null; temp: number | null; lux: number | null }; // temp in °C
export type IdealRanges = {
  min_soil_moist?: number | null;
  max_soil_moist?: number | null;
  min_temp?: number | null; // °C
  max_temp?: number | null;
  min_light_lux?: number | null;
  max_light_lux?: number | null;
};

export type SensorLine = {
  key: "soil" | "temp" | "light";
  label: string;
  status: "low" | "ok" | "high";
  text: string; // "Soil moisture 72%, above its ideal 40–60%"
};

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const cToF = (c: number) => (c * 9) / 5 + 32;
const lux = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${Math.round(n)}`);

// One line per reading that has both a live value and an ideal range; anything that
// cannot be computed is left out. Nothing here is about the photo.
export function sensorLines(live: LiveValues | null, ideal: IdealRanges | null, unit: "C" | "F"): SensorLine[] {
  if (!live || !ideal) return [];
  const out: SensorLine[] = [];
  const add = (
    key: SensorLine["key"],
    label: string,
    v: number | null,
    min: number | null | undefined,
    max: number | null | undefined,
    show: (n: number) => string,
  ) => {
    if (!num(v) || !num(min) || !num(max)) return;
    const status = v < min ? "low" : v > max ? "high" : "ok";
    const where = status === "low" ? "below" : status === "high" ? "above" : "inside";
    out.push({ key, label, status, text: `${label} ${show(v)}, ${where} its ideal ${show(min).replace(/[^\d.k-]+$/, "")}–${show(max)}` });
  };
  add("soil", "Soil moisture", live.soil, ideal.min_soil_moist, ideal.max_soil_moist, (n) => `${Math.round(n)}%`);
  const t = (c: number) => (unit === "F" ? `${Math.round(cToF(c))}°F` : `${Math.round(c)}°C`);
  add("temp", "Temperature", live.temp, ideal.min_temp, ideal.max_temp, t);
  add("light", "Light", live.lux, ideal.min_light_lux, ideal.max_light_lux, (n) => `${lux(n)} lux`);
  return out;
}
