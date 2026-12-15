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

export type AlertMode = "off" | "on" | "morning" | "evening";
export const ALERT_LABEL: Record<AlertMode, string> = {
  off: "Off", on: "On", morning: "Morning", evening: "Night",
};

// What the Alert notifications row shows for the stored setting. null while it is still loading.
export function alertModeFor(nudgeTime: string | null | undefined, enabled: boolean | null | undefined): AlertMode | null {
  if (enabled === null || enabled === undefined) return null;
  if (!enabled || nudgeTime === "never") return "off";
  if (nudgeTime === "morning" || nudgeTime === "evening") return nudgeTime;
  return "on";
}

// Off -> On -> Morning -> Night -> Off
export function nextAlertMode(mode: AlertMode): AlertMode {
  return { off: "on", on: "morning", morning: "evening", evening: "off" }[mode] as AlertMode;
}

export function alertSettingFor(mode: AlertMode): { enabled: boolean; nudgeTime: NudgeTime } {
  if (mode === "off") return { enabled: false, nudgeTime: "never" };
  if (mode === "on") return { enabled: true, nudgeTime: "only_problems" };
  return { enabled: true, nudgeTime: mode };
}

export function alertsEnabledForNudge(nudgeTime: NudgeTime): boolean {
  return nudgeTime !== "never";
}
