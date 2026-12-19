/** Orchestrator gateway (:8080) is the only backend this console talks to (.agent/CONTRACTS.md). */
export const API_BASE: string = (
  process.env.NEXT_PUBLIC_ORCHESTRATOR_API_URL ??
  process.env.NEXT_PUBLIC_API_BASE ??
  "http://localhost:8080"
).replace(/\/+$/, "");

export const PWA_URL: string = (
  process.env.NEXT_PUBLIC_RAKSHAK_PWA_URL ?? "http://localhost:3001"
).replace(/\/+$/, "");

export const SSE_PATH = "/api/v1/stream/events";
export const REQUEST_TIMEOUT_MS = 8000;

export function apiUrl(path: string): string {
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}

export interface PwaUrlParams {
  embed?: boolean;
  incident?: string | null;
  lang?: "or" | "ta" | "hi" | "en";
  theme?: "day-civic" | "night-command";
  fast?: boolean;
  tab?: "sos" | "coach" | "rahveer";
}

export function pwaUrl(params: PwaUrlParams = {}): string {
  const qs = new URLSearchParams();
  if (params.embed) qs.set("embed", "1");
  if (params.incident) qs.set("incident", params.incident);
  if (params.lang) qs.set("lang", params.lang);
  if (params.theme) qs.set("theme", params.theme);
  if (params.fast) qs.set("fast", "1");
  if (params.tab) qs.set("tab", params.tab);
  const query = qs.toString();
  return query ? `${PWA_URL}/?${query}` : `${PWA_URL}/`;
}
