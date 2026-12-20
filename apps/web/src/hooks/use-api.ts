"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiGet, describeError, ApiError } from "@/lib/api";

export type ApiState<T> =
  | { status: "loading"; data: T | null; error: null }
  | { status: "ok"; data: T; error: null }
  | { status: "error"; data: T | null; error: string; offline: boolean };

/** GET a gateway path; keeps last good data on refresh errors; optional polling interval. */
export function useApi<T>(path: string | null, pollMs?: number) {
  const [state, setState] = useState<ApiState<T>>({ status: "loading", data: null, error: null });
  const dataRef = useRef<T | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (!path) return;
      setState((s) => ({ status: "loading", data: s.data, error: null }));
      try {
        const data = await apiGet<T>(path, signal);
        if (signal?.aborted) return;
        dataRef.current = data;
        setState({ status: "ok", data, error: null });
      } catch (err) {
        if (signal?.aborted) return;
        setState({
          status: "error",
          data: dataRef.current,
          error: describeError(err),
          offline: err instanceof ApiError && err.unreachable,
        });
      }
    },
    [path],
  );

  useEffect(() => {
    if (!path) return;
    const ctrl = new AbortController();
    void load(ctrl.signal);
    const id = pollMs ? window.setInterval(() => void load(ctrl.signal), pollMs) : undefined;
    return () => {
      ctrl.abort();
      if (id) window.clearInterval(id);
    };
  }, [path, pollMs, load]);

  return { ...state, reload: () => load() };
}
