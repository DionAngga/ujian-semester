import { createSign } from "crypto";
import { googleConfig } from "./config";

const SCOPE = "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.readonly";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

type TokenState = { token: string; expiresAt: number };

const store = globalThis as typeof globalThis & { __bankSoalGoogleToken?: TokenState | undefined };

function base64url(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

function buildAssertion(clientEmail: string, privateKey: string) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64url(
    JSON.stringify({
      iss: clientEmail,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: now,
      exp: now + 3600,
    }),
  );
  const unsigned = `${header}.${claim}`;
  const signer = createSign("RSA-SHA256");
  signer.update(unsigned);
  signer.end();
  const signature = signer.sign(privateKey, "base64url");
  return `${unsigned}.${signature}`;
}

async function requestToken() {
  const { clientEmail, privateKey } = googleConfig();
  let assertion: string;
  try {
    assertion = buildAssertion(clientEmail, privateKey);
  } catch {
    throw new Error("GOOGLE_PRIVATE_KEY tidak bisa dipakai. Periksa format kunci service account.");
  }

  const response = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    cache: "no-store",
  });
  const data = (await response.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string };
  if (!response.ok || !data.access_token) {
    throw new Error(`Google menolak kredensial service account: ${data.error_description ?? response.status}.`);
  }
  const state: TokenState = {
    token: data.access_token,
    expiresAt: Date.now() + Math.max(60, (data.expires_in ?? 3600) - 90) * 1000,
  };
  store.__bankSoalGoogleToken = state;
  return state.token;
}

export async function getAccessToken() {
  const cached = store.__bankSoalGoogleToken;
  if (cached && cached.expiresAt > Date.now()) return cached.token;
  return requestToken();
}

export function resetAccessToken() {
  store.__bankSoalGoogleToken = undefined;
}

export async function googleFetch(url: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(url, { ...init, headers, cache: "no-store" });
  if (response.status === 401 && retry) {
    resetAccessToken();
    return googleFetch(url, init, false);
  }
  return response;
}

export async function googleJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await googleFetch(url, init);
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const detail = extractGoogleError(data) || `HTTP ${response.status}`;
    throw new Error(`Google API gagal: ${detail}`);
  }
  return data as T;
}

function extractGoogleError(data: unknown) {
  if (!data || typeof data !== "object") return "";
  const error = (data as { error?: { message?: string } | string }).error;
  if (typeof error === "string") return error;
  if (error && typeof error === "object" && typeof error.message === "string") return error.message;
  return "";
}
