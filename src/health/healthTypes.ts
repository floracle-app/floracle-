// The shape of a health check answer. Our backend passes Kindwise plant.health's JSON
// through unchanged; __fixtures__/health_real_response.json is a real example.
// Only `result` is guaranteed. Everything else is optional, because Kindwise can leave
// fields out (for example details.is_harmful, or is_plant on some answers).
// No React Native imports here, so Node can run the tests.

export type HealthVerdict = {
  probability?: number;
  threshold?: number;
  binary?: boolean; // is_healthy.binary = false means a problem was found
};

export type HealthTreatment = {
  chemical?: string[];
  biological?: string[];
  prevention?: string[];
};

export type HealthSuggestionDetails = {
  local_name?: string; // "Rust"
  description?: string;
  url?: string; // where "Learn more" goes
  treatment?: HealthTreatment;
  is_harmful?: boolean; // not always sent
  language?: string;
  entity_id?: string;
};

export type HealthSuggestion = {
  id?: string;
  name?: string; // "Pucciniales" (the scientific name)
  probability?: number; // 0..1
  details?: HealthSuggestionDetails;
};

// A follow-up question Kindwise can ask when it is unsure. We only show its text.
export type HealthQuestion = {
  text?: string;
  translation?: string;
};

export type HealthResult = {
  is_plant?: HealthVerdict;
  is_healthy?: HealthVerdict;
  disease?: {
    suggestions?: HealthSuggestion[];
    question?: HealthQuestion | null;
  };
};

export type HealthResponse = {
  result: HealthResult;
  access_token?: string;
  model_version?: string;
  custom_id?: string | null;
  status?: string;
  sla_compliant_client?: boolean;
  sla_compliant_system?: boolean;
  created?: number;
  completed?: number;
};
