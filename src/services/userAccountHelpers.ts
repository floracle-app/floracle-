// Pure helpers for Settings units and password validation (tested via node --test).

export function nextTempUnit(current: "C" | "F"): "C" | "F" {
  return current === "F" ? "C" : "F";
}

export function formatUnitsSummary(
  tempUnit: "C" | "F",
  potSizeUnit: "in" | "cm" = "in",
): string {
  return `${tempUnit === "C" ? "°C" : "°F"} / ${potSizeUnit === "cm" ? "cm" : "in"}`;
}

export function validatePasswordChange(
  currentPassword: string,
  newPassword: string,
  confirmPassword: string,
): string | null {
  if (newPassword.length < 8) {
    return "New password must be at least 8 characters.";
  }
  if (newPassword !== confirmPassword) {
    return "New passwords do not match.";
  }
  if (currentPassword && currentPassword === newPassword) {
    return "Choose a different password from your current one.";
  }
  return null;
}
