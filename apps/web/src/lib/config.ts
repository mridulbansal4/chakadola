/** Orchestrator gateway (:8080) is the only backend this console talks to (.agent/CONTRACTS.md). */
export const API_BASE: string = (
  process.env.NEXT_PUBLIC_ORCHESTRATOR_API_URL ??
  process.env.NEXT_PUBLIC_API_BASE ??
  "http://localhost:8080"
).replace(/\/+$/, "");

export const PWA_URL: string = (
  process.env.NEXT_PUBLIC_RAKSHAK_PWA_URL ?? "http://localhost:3001"
).replace(/\/+$/, "");

/** Canonical verified IIT Madras CoERS 2027 (Unstop #1849206 · Theme 03) deliverables & founder profiles. */
export const SUBMISSION_LINKS = {
  card01IdeaCanva: "https://canva.link/aund9o1z40kkqpp",
  card02GithubRepo: "https://github.com/mridulbansal4/chakadola",
  card03DemoVideoDrive: "https://drive.google.com/file/d/1lb0UZK02YeaCFcVkdNvrP-m3Xig6M0Qd/view?usp=sharing",
  card04PitchDeckCanva: "https://canva.link/v5bx519d042w2go",
  liveWebApp: "https://chakadola.duckdns.org/",
  linkedinMridul: "https://www.linkedin.com/in/mridulbansal4/",
  linkedinSrujan: "https://www.linkedin.com/in/satavsrujan/",
  linkedinHarshad: "https://www.linkedin.com/in/harshad-dhavane-b60154310/",
} as const;

export const SSE_PATH = "/api/v1/stream/events";
export const REQUEST_TIMEOUT_MS = 8000;

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return API_BASE ? `${API_BASE}${cleanPath}` : cleanPath;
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

export function pwaDispatchUrl(slugOrIncidentId: string, lang: "or" | "ta" | "hi" | "en" = "or"): string {
  const enc = encodeURIComponent(slugOrIncidentId);
  return `${PWA_URL}/r/${enc}?incident=${enc}&lang=${lang}`;
}
