import { apiUrl, REQUEST_TIMEOUT_MS } from "./config";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number | null,
    readonly detail?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
  /** true when the gateway could not be reached at all (offline / refused / timeout). */
  get unreachable(): boolean {
    return this.status === null;
  }
}

export interface RequestOptions {
  method?: "GET" | "POST";
  body?: unknown;
  idempotent?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}

function newIdempotencyKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/** JSON request against the gateway with timeout and RFC 9457 problem+json error mapping. */
export async function apiRequest<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const ctrl = new AbortController();
  const effectiveTimeout = opts.timeoutMs ?? REQUEST_TIMEOUT_MS;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, effectiveTimeout);
  opts.signal?.addEventListener("abort", () => ctrl.abort());
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  if (opts.idempotent) headers["Idempotency-Key"] = newIdempotencyKey();
  let res: Response;
  try {
    res = await fetch(apiUrl(path), {
      method: opts.method ?? "GET",
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      signal: ctrl.signal,
      cache: "no-store",
    });
  } catch {
    if (timedOut) {
      throw new ApiError(`Request timed out after ${Math.round(effectiveTimeout / 1000)}s`, 504);
    }
    if (opts.signal?.aborted) {
      throw new ApiError("Request cancelled", 499);
    }
    throw new ApiError("Gateway unreachable", null);
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (!res.ok) {
    const problem = data as { title?: string; detail?: string } | null;
    const msg = problem?.detail ?? problem?.title ?? `HTTP ${res.status}`;
    throw new ApiError(msg, res.status, data);
  }
  return data as T;
}

export const apiGet = <T>(path: string, signal?: AbortSignal, timeoutMs?: number) =>
  apiRequest<T>(path, { signal, timeoutMs });
export const apiPost = <T>(path: string, body: unknown, idempotent = false, timeoutMs?: number) =>
  apiRequest<T>(path, { method: "POST", body, idempotent, timeoutMs });

/** Accepts `[...]`, `{items:[...]}`, `{data:[...]}` or `{<key>:[...]}` list envelopes. */
export function asArray<T>(raw: unknown, key?: string): T[] {
  if (Array.isArray(raw)) return raw as T[];
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    for (const k of [key, "items", "data", "results"].filter(Boolean) as string[]) {
      if (Array.isArray(obj[k])) return obj[k] as T[];
    }
  }
  return [];
}

export function describeError(err: unknown): string {
  if (err instanceof ApiError) {
    return err.unreachable ? "Gateway offline - start the orchestrator on :8080" : err.message;
  }
  return err instanceof Error ? err.message : "Unknown error";
}
