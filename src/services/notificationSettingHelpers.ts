// Pure notification & reminder helpers (no native imports so `node --test` can run directly).

export type NudgeTime = "morning" | "evening" | "only_problems" | "never";

export const NUDGE_CYCLE: readonly NudgeTime[] = [
  "morning",
  "evening",
  "only_problems",
  "never",
];

const NUDGE_LABELS: Record<NudgeTime, string> = {
  morning: "Morning",
  evening: "Evening",
  only_problems: "Problems only",
  never: "Off",
};

export function formatNudgeTime(value: string | null | undefined, enabled?: boolean | null): string {
  if (enabled === false || value === "never") return "Off";
  if (!value) return enabled === null || enabled === undefined ? "…" : "Daily";
  return NUDGE_LABELS[value as NudgeTime] ?? value;
}

export function nextNudgeTime(current: string | null | undefined): NudgeTime {
  const idx = current ? NUDGE_CYCLE.indexOf(current as NudgeTime) : -1;
  return NUDGE_CYCLE[(idx + 1) % NUDGE_CYCLE.length];
}

export function alertsEnabledForNudge(nudgeTime: NudgeTime): boolean {
  return nudgeTime !== "never";
}
