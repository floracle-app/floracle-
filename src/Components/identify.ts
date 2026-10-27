import { Platform } from "react-native";
import { API_URL } from "../config";

export const USE_MOCK_IDENTIFY = false;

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

  if (Platform.OS === "web") {
    // Web: fetch supports Blob-based FormData parts
    const blob = await fetch(uri).then((r) => r.blob());
    formData.append("image", blob, "plant.jpg");

    let res: Response;
    try {
      res = await fetch(`${API_URL}/api/plants/identify`, {
        method: "POST",
        body: formData,
      });
    } catch (e) {
      console.log("[identify] network error:", (e as Error).message);
      throw new IdentifyError("network");
    }

    if (!res.ok) {
      let body = "";
      try { body = await res.text(); } catch {}
      console.log(`[identify] HTTP ${res.status}:`, body);
      if (res.status === 404) throw new IdentifyError("not_found");
      if (res.status === 429) throw new IdentifyError("rate_limit");
      throw new IdentifyError("network");
    }

    const data = await res.json();
    return data.results as IdentifyResult[];
  }

  // Native: Expo SDK 57's fetch is web-standard and rejects { uri, name, type }
  // parts. XMLHttpRequest still uses RN's native networking layer and accepts them.
  formData.append("image", { uri, name: "plant.jpg", type: "image/jpeg" } as any);

  return new Promise<IdentifyResult[]>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_URL}/api/plants/identify`);
    xhr.onload = () => {
      if (xhr.status === 404) {
        console.log(`[identify] HTTP ${xhr.status}:`, xhr.responseText);
        return reject(new IdentifyError("not_found"));
      }
      if (xhr.status === 429) {
        console.log(`[identify] HTTP ${xhr.status}:`, xhr.responseText);
        return reject(new IdentifyError("rate_limit"));
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        console.log(`[identify] HTTP ${xhr.status}:`, xhr.responseText);
        return reject(new IdentifyError("network"));
      }
      try {
        resolve(JSON.parse(xhr.responseText).results as IdentifyResult[]);
      } catch {
        console.log("[identify] parse error:", xhr.responseText);
        reject(new IdentifyError("network"));
      }
    };
    xhr.onerror = () => {
      console.log("[identify] network error: XHR onerror");
      reject(new IdentifyError("network"));
    };
    xhr.send(formData);
  });
}

// ── Public ────────────────────────────────────────────────────────────────────

export async function identifyPlant(uri: string): Promise<IdentifyResult[]> {
  return USE_MOCK_IDENTIFY ? mockIdentify() : realIdentify(uri);
}
