/** Orchestrator gateway (:8080) is the only backend this console talks to (.agent/CONTRACTS.md). */
export const API_BASE: string = (
  process.env.NEXT_PUBLIC_ORCHESTRATOR_API_URL ??
  process.env.NEXT_PUBLIC_API_BASE ??
  "http://localhost:8080"
).replace(/\/+$/, "");

export const SSE_PATH = "/api/v1/stream/events";
export const REQUEST_TIMEOUT_MS = 8000;

export function apiUrl(path: string): string {
  return `${API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
}
