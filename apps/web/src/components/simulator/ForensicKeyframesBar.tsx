"use client";
import { ChevronDown, Loader2, ScanEye, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { apiPost, describeError } from "@/lib/api";
import { shortHash } from "@/lib/format";

export interface NormalizedKeyframe {
  label: string;
  tSec: number | null;
  sha256: string | null;
  imageSrc: string | null;
}

export interface NormalizedInspectResult {
  clipId: string;
  detectorBackend: string;
  temporalModel: string | null;
  isCrash: boolean | null;
  confidence: number | null;
  facesBlurred: number;
  platesBlurred: number;
  digest: string | null;
  latencyMs: number | null;
  keyframes: NormalizedKeyframe[];
}

function toDataUri(b64: unknown): string | null {
  if (typeof b64 !== "string" || !b64.trim()) return null;
  return b64.startsWith("data:image/") ? b64 : `data:image/jpeg;base64,${b64}`;
}

/** Normalises POST /api/v1/vision/inspect into 4 forensic keyframes + DPDP redaction metadata. */
export function normalizeInspectKeyframes(raw: unknown, fallbackClipId: string): NormalizedInspectResult {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawKeyframes = Array.isArray(o.keyframes) ? o.keyframes : [];
  const rawTimeline = Array.isArray(o.timeline) ? o.timeline : [];
  const topSha = typeof o.redacted_frame_sha256 === "string" ? o.redacted_frame_sha256 : null;

  let keyframes: NormalizedKeyframe[] = rawKeyframes
    .filter((k): k is Record<string, unknown> => Boolean(k && typeof k === "object"))
    .slice(0, 4)
    .map((k, idx) => ({
      label: typeof k.label === "string" && k.label ? k.label : `Frame ${idx + 1}`,
      tSec: typeof k.t_s === "number" && Number.isFinite(k.t_s) ? k.t_s : null,
      sha256: typeof k.sha256 === "string" && k.sha256 ? k.sha256 : topSha,
      imageSrc: toDataUri(k.jpeg_b64),
    }));

  if (keyframes.length === 0 && rawTimeline.length > 0) {
    const fallbackLabels = ["T-2.0s", "T0", "T+1.5s", "T+5.0s"];
    const indices = [
      0,
      Math.floor((rawTimeline.length - 1) * 0.35),
      Math.floor((rawTimeline.length - 1) * 0.65),
      rawTimeline.length - 1,
    ];
    keyframes = indices.map((i, slot) => {
      const f = (rawTimeline[i] ?? {}) as Record<string, unknown>;
      return {
        label: fallbackLabels[slot] ?? `Frame ${slot + 1}`,
        tSec: typeof f.t_s === "number" && Number.isFinite(f.t_s) ? f.t_s : null,
        sha256: typeof f.sha256 === "string" && f.sha256 ? f.sha256 : topSha,
        imageSrc: toDataUri(f.jpeg_b64),
      };
    });
  }

  return {
    clipId: typeof o.clip_id === "string" && o.clip_id ? o.clip_id : fallbackClipId,
    detectorBackend:
      typeof o.detector_backend === "string" && o.detector_backend ? o.detector_backend : "yolo11-onnx:yolo11n.onnx",
    temporalModel: typeof o.temporal_model === "string" && o.temporal_model ? o.temporal_model : null,
    isCrash: typeof o.is_crash === "boolean" ? o.is_crash : null,
    confidence: typeof o.confidence === "number" && Number.isFinite(o.confidence) ? o.confidence : null,
    facesBlurred: typeof o.faces_blurred === "number" ? o.faces_blurred : 0,
    platesBlurred: typeof o.plates_blurred === "number" ? o.plates_blurred : 0,
    digest: topSha,
    latencyMs: typeof o.latency_ms === "number" && Number.isFinite(o.latency_ms) ? o.latency_ms : null,
    keyframes,
  };
}

/**
 * Collapsed-by-default (~40px) forensic keyframe bar between the Simulator Control Bar and Split-Screen Lanes.
 * Animates open/closed smoothly via `grid-template-rows: 0fr <-> 1fr` + `opacity` compression/extension
 * while keeping split-screen comparison lanes above y < 370px at 1440x900 when collapsed.
 */
export function ForensicKeyframesBar({ clipId }: { clipId: string }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [cache, setCache] = useState<Record<string, NormalizedInspectResult>>({});
  const [loadingClip, setLoadingClip] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inflightRef = useRef<string | null>(null);

  const fetchInspect = useCallback(async (targetClip: string) => {
    if (inflightRef.current === targetClip) return;
    inflightRef.current = targetClip;
    setLoadingClip(targetClip);
    setError(null);
    try {
      const raw = await apiPost<unknown>(
        "/api/v1/vision/inspect",
        { clip_id: targetClip, max_frames: 12 },
        false,
        45_000,
      );
      const parsed = normalizeInspectKeyframes(raw, targetClip);
      setCache((prev) => ({ ...prev, [targetClip]: parsed }));
    } catch (err) {
      setError(describeError(err));
    } finally {
      if (inflightRef.current === targetClip) {
        inflightRef.current = null;
      }
      setLoadingClip(null);
    }
  }, []);

  useEffect(() => {
    if (open && !cache[clipId] && inflightRef.current !== clipId) {
      void fetchInspect(clipId);
    }
  }, [open, clipId, cache, fetchInspect]);

  const data = cache[clipId] ?? null;
  const isLoading = loadingClip === clipId && !data;

  return (
    <div
      data-testid="simulator-forensic-keyframes"
      className="mb-4 overflow-clip rounded-card border border-hairline bg-surface"
    >
      <div className="flex min-h-[44px] items-center justify-between gap-3 px-4 sm:h-10 sm:min-h-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 rounded-pill px-2 -mx-2 text-left text-xs font-medium text-ink transition-colors duration-150 hover:bg-surface-subtle hover:text-ink-black active:bg-chip focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-8 sm:min-h-0"
        >
          <span className="inline-flex min-w-0 items-center gap-2">
            <ScanEye size={16} strokeWidth={1.5} aria-hidden="true" className="shrink-0 text-ink-icon" />
            <span className="truncate">
              YOLO11n ONNX &amp; DPDP Sec 7(f) forensic keyframes · Clip{" "}
              <span className="font-mono font-semibold">{clipId}</span>
            </span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1.5 text-ink-muted">
            <span className="hidden md:inline">{open ? "Hide frames" : "4 redacted frames"}</span>
            <ChevronDown
              size={16}
              strokeWidth={1.5}
              aria-hidden="true"
              className={`text-ink-icon transition-transform duration-200 ease-out motion-reduce:transition-none ${
                open ? "rotate-180" : ""
              }`}
            />
          </span>
        </button>

        <span aria-hidden="true" className="hidden h-4 w-px shrink-0 bg-hairline sm:inline-block" />

        {/* Sibling link outside button (zero nested-interactive axe violations, >=32px target-size) */}
        <Link
          href={`/vision?clip=${clipId}`}
          className="corridor-link hidden h-8 shrink-0 items-center px-1.5 text-xs font-medium transition-colors duration-150 hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:inline-flex"
        >
          Open in Vision lab →
        </Link>
      </div>

      <div
        id={panelId}
        data-open={open}
        inert={!open}
        style={{
          transition: open
            ? "grid-template-rows 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease, visibility 0ms linear 0ms"
            : "grid-template-rows 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease, visibility 0ms linear 280ms",
        }}
        className={`grid motion-reduce:!transition-none ${
          open ? "visible grid-rows-[1fr] opacity-100" : "invisible grid-rows-[0fr] opacity-0"
        }`}
      >
        <div className="min-h-0 min-w-0 overflow-clip">
          <div className="border-t border-hairline bg-surface-subtle px-4 py-4">
            {isLoading ? (
              <div role="status" aria-live="polite" className="flex items-center gap-2 py-3 text-xs text-ink-muted">
                <Loader2 size={16} strokeWidth={1.5} aria-hidden="true" className="spin text-ink-icon" />
                <span>Running YOLO11n ONNX &amp; in-RAM DPDP redaction on Clip {clipId}…</span>
              </div>
            ) : error && !data ? (
              <div className="flex flex-wrap items-center justify-between gap-3 py-1 text-xs">
                <span className="text-p1">Vision inspect unavailable: {error}</span>
                <button
                  type="button"
                  onClick={() => void fetchInspect(clipId)}
                  className="press min-h-[44px] cursor-pointer rounded-pill bg-chip px-3 font-medium text-ink transition-colors duration-150 hover:bg-surface hover:text-ink-black focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] sm:h-8 sm:min-h-0"
                >
                  Retry inspect
                </button>
              </div>
            ) : data ? (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-ink-muted">
                    {data.isCrash !== null ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                        <span
                          aria-hidden="true"
                          className={`size-1.5 rounded-full ${data.isCrash ? "bg-p1" : "bg-p3"}`}
                        />
                        <span>
                          {data.isCrash ? "Crash confirmed" : "Non-crash control"}
                          {data.confidence !== null ? ` · ${(data.confidence * 100).toFixed(0)}%` : ""}
                        </span>
                      </span>
                    ) : null}

                    <span className="font-mono">{data.detectorBackend}</span>

                    {data.temporalModel ? <span>· {data.temporalModel}</span> : null}

                    <span className="font-mono tabular">
                      · {data.facesBlurred} {data.facesBlurred === 1 ? "face" : "faces"} &amp; {data.platesBlurred}{" "}
                      {data.platesBlurred === 1 ? "plate" : "plates"} blurred in RAM
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-ink-muted">
                    {data.digest ? (
                      <span className="inline-flex items-center gap-1.5 font-mono tabular">
                        <ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                        <span>SHA-256 {shortHash(data.digest, 8, 6)}</span>
                      </span>
                    ) : null}
                    <Link
                      href={`/vision?clip=${clipId}`}
                      className="corridor-link inline-flex min-h-[44px] items-center font-medium transition-colors duration-150 hover:text-ink-black sm:hidden"
                    >
                      Open in Vision lab →
                    </Link>
                  </div>
                </div>

                {data.keyframes.length > 0 ? (
                  <div className="grid grid-cols-2 gap-4 border-t border-hairline pt-3.5 lg:grid-cols-4">
                    {data.keyframes.map((kf, idx) => (
                      <figure key={`${kf.label}-${idx}`} className="flex flex-col gap-1.5">
                        <div className="aspect-video w-full overflow-clip rounded-[10px] border border-hairline bg-surface">
                          {kf.imageSrc ? (
                            <img
                              src={kf.imageSrc}
                              alt={`DPDP-redacted Clip ${clipId} forensic keyframe at ${kf.label}`}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center font-mono text-xs text-ink-muted">
                              {kf.label}
                            </div>
                          )}
                        </div>
                        <figcaption className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-mono font-medium tabular text-ink">{kf.label}</span>
                          <span className="truncate font-mono text-[11px] tabular text-ink-muted">
                            {kf.sha256
                              ? shortHash(kf.sha256, 6, 4)
                              : kf.tSec !== null
                                ? `${kf.tSec.toFixed(1)}s`
                                : "DPDP Sec 7(f)"}
                          </span>
                        </figcaption>
                      </figure>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-ink-muted">No keyframes returned for Clip {clipId}</p>
                )}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
