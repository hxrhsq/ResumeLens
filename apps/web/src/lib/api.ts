const TOKEN_KEY = "resumelens.token";

/** Dispatched on `window` whenever the API answers 401. */
export const UNAUTHORIZED_EVENT = "resumelens:unauthorized";

function readQueryToken(): string {
  if (typeof window === "undefined") return "";
  return new URLSearchParams(window.location.search).get("token") ?? "";
}

/**
 * Token used for every API call. It is read from `?token=` first (so a link can
 * carry it, mirroring the printed workbench URL) and then from sessionStorage.
 * Empty string means "no token", which is the default local-only mode.
 */
export function getApiToken(): string {
  if (typeof window === "undefined") return "";
  const fromQuery = readQueryToken();
  if (fromQuery) {
    window.sessionStorage.setItem(TOKEN_KEY, fromQuery);
    return fromQuery;
  }
  return window.sessionStorage.getItem(TOKEN_KEY) ?? "";
}

export function setApiToken(token: string): void {
  if (typeof window === "undefined") return;
  const trimmed = token.trim();
  if (trimmed) {
    window.sessionStorage.setItem(TOKEN_KEY, trimmed);
  } else {
    window.sessionStorage.removeItem(TOKEN_KEY);
  }
}

/**
 * `fetch` with the API token attached. Next.js rewrites forward request headers
 * to the backend, so the Authorization header survives the /api/* proxy.
 */
export async function apiFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers);
  const token = getApiToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  const res = await fetch(input, { ...init, headers });
  if (res.status === 401 && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(UNAUTHORIZED_EVENT));
  }
  return res;
}

export type LlmConfig = {
  apiKey?: string;
  baseUrl?: string;
  model?: string;
};

/**
 * Request headers carrying the LLM credentials.
 *
 * The key travels in a header instead of the JSON body so it is not copied into
 * devtools request payloads, proxy access logs or error reports. The backend
 * reads `X-LLM-Api-Key` / `X-LLM-Base-Url` / `X-LLM-Model` and falls back to the
 * (deprecated) body fields for older clients.
 */
export function llmHeaders(
  config: LlmConfig,
  extra: Record<string, string> = {},
): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (config.apiKey) headers["X-LLM-Api-Key"] = config.apiKey;
  if (config.baseUrl) headers["X-LLM-Base-Url"] = config.baseUrl;
  if (config.model) headers["X-LLM-Model"] = config.model;
  return headers;
}
