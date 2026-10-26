import { API_URL } from "../config";

export const USE_MOCK_IDENTIFY = true;

// ── Types ─────────────────────────────────────────────────────────────────────

export type IdentifyResult = {
  scientificName: string;
  commonNames: string[];
  score: number;
};

export type IdentifyErrorCode = "not_found" | "rate_limit" | "network";

export class IdentifyError extends Error {
  constructor(public code: IdentifyErrorCode) {
    super(code);
  }
}

// ── Mock ──────────────────────────────────────────────────────────────────────

type MockOutcome = "good" | "low_score" | "not_found" | "rate_limit" | "network_error";
const MOCK_OUTCOME: MockOutcome = "good";

const MOCK_RESULTS: IdentifyResult[] = [
  {
    scientificName: "Monstera deliciosa",
    commonNames: ["Swiss Cheese Plant"],
    score: 0.91,
  },
  {
    // Tests the × normalization path in resolve()
    scientificName: "Hibiscus × rosa-sinensis",
    commonNames: ["Chinese Hibiscus"],
    score: 0.06,
  },
  {
    // Not in our local table — tests the wider-catalog fallback
    scientificName: "Begonia maculata",
    commonNames: ["Polka Dot Begonia"],
    score: 0.03,
  },
];

function mockDelay<T>(value: T): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), 2500));
}

async function mockIdentify(): Promise<IdentifyResult[]> {
  switch (MOCK_OUTCOME) {
    case "good":
      return mockDelay(MOCK_RESULTS);
    case "low_score":
      return mockDelay(
        MOCK_RESULTS.map((r) => ({ ...r, score: r.score * 0.1 })),
      );
    case "not_found":
      await mockDelay(null);
      throw new IdentifyError("not_found");
    case "rate_limit":
      await mockDelay(null);
      throw new IdentifyError("rate_limit");
    case "network_error":
      await mockDelay(null);
      throw new IdentifyError("network");
  }
}

// ── Real API ──────────────────────────────────────────────────────────────────

async function realIdentify(uri: string): Promise<IdentifyResult[]> {
  const formData = new FormData();
  formData.append("image", { uri, name: "plant.jpg", type: "image/jpeg" } as any);

  const res = await fetch(`${API_URL}/api/plants/identify`, {
    method: "POST",
    body: formData,
  });

  if (res.status === 404) throw new IdentifyError("not_found");
  if (res.status === 429) throw new IdentifyError("rate_limit");
  if (!res.ok) throw new IdentifyError("network");

  const data = await res.json();
  return data.results as IdentifyResult[];
}

// ── Public ────────────────────────────────────────────────────────────────────

export async function identifyPlant(uri: string): Promise<IdentifyResult[]> {
  return USE_MOCK_IDENTIFY ? mockIdentify() : realIdentify(uri);
}
