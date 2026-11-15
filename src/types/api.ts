export type Climate = {
  winterSolarAvgMmol: number;
  summerSolarAvgMmol: number;
  minTempCelsius: number;
  maxTempCelsius: number;
};

export type User = {
  id: string; // UUID string
  firstName: string;
  lastName: string;
  email: string;
  zipcode?: string; // missing from older backends
  tempUnit?: "C" | "F"; // how the user wants temperatures shown
  climate: Climate;
};

// GET /api/weather?zip=… (the backend gets it from Open-Meteo).
export type Weather = {
  temperatureC: number;
  feelsLikeC: number;
  humidity: number; // %
  weatherCode: number; // WMO code, see weatherKind in services/weather.ts
  daytime: boolean;
  highC: number;
  lowC: number;
  precipProbability: number; // %
  uvIndexMax: number;
  fetchedAt: string; // ISO timestamp, when the backend fetched it
};

export type SignupRequest = {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  zipcode: string; // lowercase, matches the backend
};

export type LoginRequest = {
  email: string;
  password: string;
};

// ---- Alerts (matches the backend AlertDto) ----
export type AlertSeverity = "LOW" | "MEDIUM" | "HIGH";

export type AlertType =
    | "LOW_MOISTURE"
    | "HIGH_MOISTURE"
    | "RAPID_MOISTURE_DROP"
    | "LOW_LIGHT"
    | "HIGH_LIGHT"
    | "LOW_TEMPERATURE"
    | "HIGH_TEMPERATURE"
    | "LOW_HUMIDITY"
    | "HIGH_HUMIDITY"
    | "SENSOR_OFFLINE";

export type AlertItem = {
  id: string; // UUID string
  vesselId: string;
  vesselLabel?: string | null;
  plantName?: string | null;
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  triggeredValue: number | null;
  suggestionTitle: string | null;
  suggestionBody: string | null;
  createdAt: string; // ISO timestamp
  resolvedAt: string | null; // null = still open
};