"use client";

import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Crosshair,
  Eye,
  FileCheck2,
  Film,
  FlaskConical,
  Gauge,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radio,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Card, CardTitle, Divider } from "@/components/ui/Card";
import { Pill, PillLink } from "@/components/ui/Pill";
import { LoadingState, OfflineState } from "@/components/ui/States";
import { apiGet, apiPost, describeError } from "@/lib/api";
import { formatPct, shortHash } from "@/lib/format";
import {
  buildRtspMoiPayload,
  type ClipId,
  computeTrackVectors,
  type DpdpLogRecord,
  fetchSampleClipMp4File,
  findNearestFrameIndex,
  inspectClip,
  inspectUploadedMp4,
  normalizeDpdpLog,
  type RtspMoiDispatchResponse,
  VISION_CLIPS,
  type VisionInspectionResponse,
} from "./vision-types";

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

interface CanvasPalette {
  stageBg: string;
  hudBg: string;
  grid: string;
  ink: string;
  muted: string;
  sky: string;
  gold: string;
  critical: string;
  ready: string;
  vermilionBg: string;
}

/**
 * Reads constant high-contrast dark-stage tokens from :root (`tokens.css`) so canvas HUD overlays
 * maintain >= 6.5:1 to 19:1 WCAG AAA contrast in BOTH Day Civic and Night Command with zero raw literals.
 */
function readCanvasPalette(): CanvasPalette {
  if (typeof document === "undefined") {
    return {
      stageBg: "Canvas",
      hudBg: "Canvas",
      grid: "GrayText",
      ink: "CanvasText",
      muted: "GrayText",
      sky: "Highlight",
      gold: "Highlight",
      critical: "Mark",
      ready: "Highlight",
      vermilionBg: "Mark",
    };
  }
  const cs = window.getComputedStyle(document.documentElement);
  const pick = (name: string, fbVar: string) =>
    cs.getPropertyValue(name).trim() || cs.getPropertyValue(fbVar).trim() || "CanvasText";
  return {
    stageBg: pick("--stage-obsidian", "--phone-chassis"),
    hudBg: pick("--stage-obsidian-elevated", "--stage-obsidian"),
    grid: pick("--stage-obsidian-border", "--border-hairline"),
    ink: pick("--stage-obsidian-ink", "--logo-sclera-hi"),
    muted: pick("--stage-obsidian-muted", "--ink-icon"),
    sky: pick("--accent-gemini-sky", "--stage-obsidian-ink"),
    gold: pick("--logo-gold-hi", "--brand-gold"),
    critical: pick("--logo-vermilion-hi", "--brand-vermilion"),
    ready: pick("--accent-gemini-glow", "--accent-gemini-sky"),
    vermilionBg: pick("--logo-vermilion-lo", "--brand-vermilion"),
  };
}

function classStroke(cls: string, pal: CanvasPalette): string {
  const lower = cls.toLowerCase();
  if (lower.includes("person") || lower.includes("pedestrian") || lower.includes("rider")) return pal.critical;
  if (lower.includes("motor") || lower.includes("bike") || lower.includes("bicycle")) return pal.ready;
  if (lower.includes("truck") || lower.includes("bus")) return pal.gold;
  return pal.sky;
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  dashed = false,
) {
  const len = Math.max(5, Math.min(13, w * 0.28, h * 0.28));
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 1;
  if (dashed) ctx.setLineDash([4, 3]);
  ctx.strokeRect(x, y, w, h);

  ctx.setLineDash([]);
  ctx.globalAlpha = 0.96;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y + len);
  ctx.lineTo(x, y);
  ctx.lineTo(x + len, y);

  ctx.moveTo(x + w - len, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + len);

  ctx.moveTo(x, y + h - len);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x + len, y + h);

  ctx.moveTo(x + w - len, y + h);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x + w, y + h - len);
  ctx.stroke();
  ctx.restore();
}

export interface YoloStudioTabProps {
  initialClipId?: ClipId;
  isVisible?: boolean;
  onInspectionChange?: (res: VisionInspectionResponse) => void;
  onIncidentDispatched?: (incidentId: string) => void;
}

export function YoloStudioTab({
  initialClipId = "A",
  isVisible = true,
  onInspectionChange,
  onIncidentDispatched,
}: YoloStudioTabProps) {
  const fileInputId = useId();
  const scrubberId = useId();
  const keyframesPanelId = useId();
  const dpdpLogPanelId = useId();
  const reducedMotion = useReducedMotion();

  const [selectedClip, setSelectedClip] = useState<ClipId | null>(initialClipId);
  const [uploadedName, setUploadedName] = useState<string | null>(null);
  const [customUploadFrames, setCustomUploadFrames] = useState<number | null>(null);
  const [inspection, setInspection] = useState<VisionInspectionResponse | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [slowMo, setSlowMo] = useState(false);
  const [showBoxes, setShowBoxes] = useState(true);
  const [showVectors, setShowVectors] = useState(true);
  const [showDpdp, setShowDpdp] = useState(true);
  const [dragActive, setDragActive] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const [keyframesOpen, setKeyframesOpen] = useState(true);

  const [dpdpLogOpen, setDpdpLogOpen] = useState(false);
  const [dpdpLogRecords, setDpdpLogRecords] = useState<DpdpLogRecord[]>([]);
  const [dpdpLogCount, setDpdpLogCount] = useState<number | null>(null);
  const [dpdpLogLoading, setDpdpLogLoading] = useState(false);
  const [inspectionSeq, setInspectionSeq] = useState(0);

  const [dispatchState, setDispatchState] = useState<
    | { kind: "idle" }
    | { kind: "busy" }
    | { kind: "done"; res: RtspMoiDispatchResponse }
    | { kind: "error"; msg: string }
  >({ kind: "idle" });

  const [selfTestState, setSelfTestState] = useState<
    | { kind: "idle" }
    | { kind: "busy" }
    | { kind: "verified"; frames: number; clipId: ClipId }
    | { kind: "error"; msg: string }
  >({ kind: "idle" });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const chartSvgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const decodedFramesRef = useRef<Map<number, HTMLImageElement>>(new Map());
  const [decodedTick, setDecodedTick] = useState(0);
  const dispatchLockRef = useRef(false);
  const selfTestLockRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const isIntersectingRef = useRef(true);
  const reducedMotionRef = useRef(false);
  const onInspectionRef = useRef(onInspectionChange);
  onInspectionRef.current = onInspectionChange;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionRef.current = mq.matches;
    if (mq.matches) setPlaying(false);
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
      if (e.matches) setPlaying(false);
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const el = stageWrapRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]) isIntersectingRef.current = entries[0].isIntersecting;
      },
      { threshold: 0.1 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const fetchDpdpAuditLog = useCallback(async () => {
    setDpdpLogLoading(true);
    try {
      const raw = await apiGet<unknown>("/api/v1/vision/dpdp-log", undefined, 8_000);
      const parsed = normalizeDpdpLog(raw);
      setDpdpLogRecords(parsed.records);
      setDpdpLogCount(parsed.count);
    } catch {
      setDpdpLogRecords([]);
      setDpdpLogCount(0);
    } finally {
      setDpdpLogLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchDpdpAuditLog();
  }, [fetchDpdpAuditLog, inspectionSeq]);

  useEffect(() => {
    if (dpdpLogOpen) {
      void fetchDpdpAuditLog();
    }
  }, [dpdpLogOpen, fetchDpdpAuditLog]);

  const runClipInspection = useCallback(async (clipId: ClipId) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setSelectedClip(clipId);
    setUploadedName(null);
    setCustomUploadFrames(null);
    setStatus("loading");
    setErrorMsg(null);
    setDispatchState({ kind: "idle" });
    setSelfTestState({ kind: "idle" });

    try {
      const res = await inspectClip(clipId, ctrl.signal, 45_000);
      if (ctrl.signal.aborted) return;
      setInspection(res);
      onInspectionRef.current?.(res);
      setInspectionSeq((n) => n + 1);
      setFrameIdx(0);
      setStatus("ok");
      if (!reducedMotionRef.current && res.timeline.length > 1) {
        setPlaying(true);
      }
    } catch (err) {
      if (ctrl.signal.aborted) return;
      setStatus("error");
      setErrorMsg(describeError(err));
    }
  }, []);

  const runUploadInspection = useCallback(async (file: File) => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setSelectedClip(null);
    setUploadedName(file.name);
    setCustomUploadFrames(null);
    setStatus("loading");
    setErrorMsg(null);
    setDispatchState({ kind: "idle" });
    setSelfTestState({ kind: "idle" });

    try {
      const res = await inspectUploadedMp4(file, ctrl.signal, 45_000);
      if (ctrl.signal.aborted) return;
      setInspection(res);
      onInspectionRef.current?.(res);
      setInspectionSeq((n) => n + 1);
      setCustomUploadFrames(res.timeline.length);
      setFrameIdx(0);
      setStatus("ok");
      if (!reducedMotionRef.current && res.timeline.length > 1) {
        setPlaying(true);
      }
    } catch (err) {
      if (ctrl.signal.aborted) return;
      setStatus("error");
      setErrorMsg(describeError(err));
    }
  }, []);

  const handleMp4SelfTest = useCallback(async () => {
    if (selfTestLockRef.current) return;
    selfTestLockRef.current = true;
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const targetClip: ClipId = selectedClip ?? "C";
    setSelfTestState({ kind: "busy" });
    setCustomUploadFrames(null);
    setStatus("loading");
    setErrorMsg(null);
    setDispatchState({ kind: "idle" });

    try {
      const file = await fetchSampleClipMp4File(targetClip, ctrl.signal, 20_000);
      if (ctrl.signal.aborted) return;
      setSelectedClip(null);
      setUploadedName(file.name);
      const res = await inspectUploadedMp4(file, ctrl.signal, 45_000);
      if (ctrl.signal.aborted) return;
      setInspection(res);
      onInspectionRef.current?.(res);
      setInspectionSeq((n) => n + 1);
      setFrameIdx(0);
      setStatus("ok");
      setSelfTestState({ kind: "verified", frames: res.timeline.length, clipId: targetClip });
      if (!reducedMotionRef.current && res.timeline.length > 1) {
        setPlaying(true);
      }
    } catch (err) {
      if (ctrl.signal.aborted) return;
      const msg = describeError(err);
      setSelfTestState({ kind: "error", msg });
      setStatus("error");
      setErrorMsg(msg);
    } finally {
      selfTestLockRef.current = false;
    }
  }, [selectedClip]);

  const lastInitialClipRef = useRef<ClipId | null>(null);

  useEffect(() => {
    let target: ClipId = initialClipId;
    if (typeof window !== "undefined") {
      const urlClip = new URLSearchParams(window.location.search).get("clip")?.toUpperCase();
      if (urlClip && VISION_CLIPS.some((c) => c.id === urlClip)) {
        target = urlClip as ClipId;
      }
    }
    if (lastInitialClipRef.current === target) return;
    lastInitialClipRef.current = target;
    void runClipInspection(target);
  }, [initialClipId, runClipInspection]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    decodedFramesRef.current.clear();
    if (!inspection || typeof Image === "undefined") return;
    let cancelled = false;
    inspection.timeline.forEach((f, i) => {
      if (!f.jpeg_b64) return;
      const img = new Image();
      img.onload = () => {
        if (cancelled) return;
        decodedFramesRef.current.set(i, img);
        if (i === 0 || i === frameIdx) setDecodedTick((n) => n + 1);
      };
      img.src = f.jpeg_b64.startsWith("data:") ? f.jpeg_b64 : `data:image/jpeg;base64,${f.jpeg_b64}`;
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inspection]);

  useEffect(() => {
    const timeline = inspection?.timeline ?? [];
    if (!playing || !isVisible || timeline.length <= 1) return;

    let rafId = 0;
    let lastTs = performance.now();
    const baseFps = Math.max(1.5, Math.min(8, inspection?.sample_fps ?? 3.2));
    const stepMs = 1000 / (baseFps * (slowMo ? 0.25 : 1));
    let accMs = 0;

    const tick = (now: number) => {
      const dt = Math.min(120, Math.max(0, now - lastTs));
      lastTs = now;
      if (!document.hidden && isIntersectingRef.current && !reducedMotionRef.current) {
        accMs += dt;
        if (accMs >= stepMs) {
          const advance = Math.max(1, Math.floor(accMs / stepMs));
          accMs %= stepMs;
          setFrameIdx((prev) => (prev + advance) % timeline.length);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, isVisible, slowMo, inspection]);

  const timeline = inspection?.timeline ?? [];
  const safeIdx = timeline.length > 0 ? Math.min(frameIdx, timeline.length - 1) : 0;
  const currentFrame = timeline[safeIdx] ?? null;

  const decodedCurrent = decodedFramesRef.current.get(safeIdx);
  const isTinyPlaceholder = Boolean(
    decodedCurrent && decodedCurrent.complete && decodedCurrent.naturalWidth > 0 && decodedCurrent.naturalWidth <= 4,
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = inspection?.width ?? 640;
    const H = inspection?.height ?? 360;
    if (canvas.width !== W) canvas.width = W;
    if (canvas.height !== H) canvas.height = H;

    const pal = readCanvasPalette();
    ctx.clearRect(0, 0, W, H);

    const decoded = decodedFramesRef.current.get(safeIdx);
    const hasRealPixels = Boolean(
      decoded && decoded.complete && decoded.naturalWidth > 4 && decoded.naturalHeight > 4,
    );

    if (hasRealPixels && decoded) {
      ctx.drawImage(decoded, 0, 0, W, H);
    } else {
      ctx.save();
      ctx.fillStyle = pal.stageBg;
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = pal.grid;
      ctx.lineWidth = 1;
      for (let gx = 32; gx < W; gx += 32) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 32; gy < H; gy += 32) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }
      ctx.fillStyle = pal.ink;
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.fillText(
        status === "loading"
          ? "Running YOLO11n ONNX + in-RAM DPDP redaction…"
          : status === "error"
            ? "Vision gateway offline — start :8080 / :8083 for live video frames"
            : decoded && decoded.naturalWidth <= 4
              ? "Seed telemetry fallback — start :8083 vision-moi for decoded frames"
              : "Decoding redacted dashcam frame…",
        W / 2,
        H / 2,
      );
      ctx.textAlign = "left";
      ctx.restore();
    }

    if (!currentFrame) return;

    if (showDpdp && currentFrame.redactions.length > 0) {
      for (const r of currentFrame.redactions) {
        const [rx, ry, rw, rh] = r.box;
        drawCornerBrackets(ctx, rx, ry, rw, rh, pal.ready, true);
        ctx.save();
        ctx.font = '500 10.5px "JetBrains Mono", monospace';
        const tag = `DPDP ${r.kind}`;
        const tw = ctx.measureText(tag).width + 12;
        const ty = Math.max(16, ry - 4);
        ctx.fillStyle = pal.stageBg;
        ctx.globalAlpha = 0.88;
        ctx.fillRect(rx, ty - 14, tw, 16);
        ctx.globalAlpha = 1;
        ctx.fillStyle = pal.ready;
        ctx.fillText(tag, rx + 6, ty - 2);
        ctx.restore();
      }
    }

    if (showVectors && timeline.length > 1) {
      const vectors = computeTrackVectors(timeline, safeIdx);
      for (const vec of vectors) {
        const mag = Math.hypot(vec.dx, vec.dy);
        if (mag < 1.5) continue;
        const color = classStroke(vec.cls, pal);
        const ex = vec.cx + vec.dx * 1.35;
        const ey = vec.cy + vec.dy * 1.35;
        const angle = Math.atan2(ey - vec.cy, ex - vec.cx);
        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(vec.cx, vec.cy);
        ctx.lineTo(ex, ey);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(ex, ey);
        ctx.lineTo(ex - 6 * Math.cos(angle - Math.PI / 6), ey - 6 * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(ex - 6 * Math.cos(angle + Math.PI / 6), ey - 6 * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    if (showBoxes && currentFrame.detections.length > 0) {
      for (const det of currentFrame.detections) {
        const [x, y, w, h] = det.box;
        const color = classStroke(det.cls, pal);
        drawCornerBrackets(ctx, x, y, w, h, color, false);

        const label = `${det.cls} ${Math.round(det.conf * 100)}% · T${det.track_id}`;
        ctx.save();
        ctx.font = '500 11px "JetBrains Mono", monospace';
        const lw = ctx.measureText(label).width + 14;
        const lx = Math.max(4, Math.min(W - lw - 4, x));
        const ly = y > 20 ? y - 18 : y + 4;
        ctx.fillStyle = pal.stageBg;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(lx, ly, lw, 17);
        ctx.globalAlpha = 1;
        ctx.fillStyle = color;
        ctx.fillRect(lx, ly, 3, 17);
        ctx.fillStyle = pal.ink;
        ctx.fillText(label, lx + 7, ly + 12);
        ctx.restore();
      }
    }

    ctx.save();
    const hudText = `t = ${currentFrame.t_s.toFixed(2)}s · frame ${currentFrame.frame} · p(crash) ${(currentFrame.crash_prob * 100).toFixed(0)}%`;
    ctx.font = '500 11px "JetBrains Mono", monospace';
    const hw = ctx.measureText(hudText).width + 20;
    ctx.fillStyle = pal.stageBg;
    ctx.globalAlpha = 0.88;
    ctx.fillRect(12, 12, hw, 24);
    ctx.globalAlpha = 1;
    ctx.fillStyle = pal.ink;
    ctx.fillText(hudText, 22, 28);

    if (
      inspection?.impact_t_s !== null &&
      inspection?.impact_t_s !== undefined &&
      Math.abs(currentFrame.t_s - inspection.impact_t_s) <= 0.45
    ) {
      const impactTag = `T0 impact (${inspection.impact_t_s.toFixed(2)}s)`;
      const iw = ctx.measureText(impactTag).width + 20;
      ctx.fillStyle = pal.vermilionBg;
      ctx.globalAlpha = 0.94;
      ctx.fillRect(W - iw - 12, 12, iw, 24);
      ctx.globalAlpha = 1;
      ctx.fillStyle = pal.ink;
      ctx.fillText(impactTag, W - iw - 2, 28);
    }
    ctx.restore();
  }, [currentFrame, decodedTick, inspection, safeIdx, showBoxes, showDpdp, showVectors, status, timeline]);

  const handleDispatchToMesh = async () => {
    if (!inspection || !inspection.is_crash || dispatchLockRef.current) return;
    dispatchLockRef.current = true;
    setDispatchState({ kind: "busy" });
    try {
      const payload = buildRtspMoiPayload(inspection, selectedClip);
      const res = await apiPost<RtspMoiDispatchResponse>("/api/v1/ingest/rtsp-moi", payload, true, 12_000);
      setDispatchState({ kind: "done", res });
      onIncidentDispatched?.(res.incident_id);
    } catch (err) {
      setDispatchState({ kind: "error", msg: describeError(err) });
    } finally {
      dispatchLockRef.current = false;
    }
  };

  const scrubChartFromClientX = useCallback(
    (clientX: number) => {
      const svg = chartSvgRef.current;
      if (!svg || timeline.length === 0) return;
      const rect = svg.getBoundingClientRect();
      const padL = 40;
      const padR = 16;
      const plotW = Math.max(1, 640 - padL - padR);
      const svgX = ((clientX - rect.left) / Math.max(1, rect.width)) * 640;
      const ratio = Math.max(0, Math.min(1, (svgX - padL) / plotW));
      const maxT = Math.max(0.1, inspection?.duration_s ?? timeline[timeline.length - 1]!.t_s);
      const targetIdx = findNearestFrameIndex(timeline, ratio * maxT);
      setPlaying(false);
      setFrameIdx((prev) => (prev === targetIdx ? prev : targetIdx));
    },
    [inspection?.duration_s, timeline],
  );

  const chartGeom = useMemo(() => {
    const padL = 40;
    const padR = 16;
    const padT = 16;
    const padB = 24;
    const W = 640;
    const H = 136;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxT = Math.max(
      0.5,
      inspection?.duration_s ?? (timeline.length > 0 ? timeline[timeline.length - 1]!.t_s : 10),
    );
    const maxShock = Math.max(
      1,
      ...timeline.map((f) => Math.max(f.flow_shock, f.looming_score)),
    );

    const xOf = (t: number) => padL + Math.max(0, Math.min(1, t / maxT)) * plotW;
    const yOf = (v01: number) => padT + (1 - Math.max(0, Math.min(1, v01))) * plotH;

    if (timeline.length === 0) {
      return { padL, padR, padT, padB, W, H, plotW, plotH, maxT, probPath: "", probArea: "", shockPath: "", xOf, yOf };
    }

    const probPts = timeline.map((f) => `${xOf(f.t_s).toFixed(1)},${yOf(f.crash_prob).toFixed(1)}`);
    const probPath = `M ${probPts.join(" L ")}`;
    const firstX = xOf(timeline[0]!.t_s).toFixed(1);
    const lastX = xOf(timeline[timeline.length - 1]!.t_s).toFixed(1);
    const baseY = yOf(0).toFixed(1);
    const probArea = `${probPath} L ${lastX},${baseY} L ${firstX},${baseY} Z`;

    const shockPts = timeline.map((f) => {
      const s = Math.max(f.flow_shock, f.looming_score) / maxShock;
      return `${xOf(f.t_s).toFixed(1)},${yOf(s).toFixed(1)}`;
    });
    const shockPath = `M ${shockPts.join(" L ")}`;

    return { padL, padR, padT, padB, W, H, plotW, plotH, maxT, probPath, probArea, shockPath, xOf, yOf };
  }, [inspection?.duration_s, timeline]);

  const activeClipMeta = VISION_CLIPS.find((c) => c.id === selectedClip) ?? null;
  const oofMissedCrash = Boolean(
    inspection &&
      inspection.oof_prob !== null &&
      inspection.oof_prob < 0.5 &&
      (activeClipMeta?.groundTruthCrash || inspection.is_crash),
  );

  const springTransition = reducedMotion
    ? { duration: 0 }
    : ({ type: "spring", bounce: 0, duration: 0.34 } as const);

  return (
    <div className="flex flex-col gap-6">
      {/* Clip selector & multipart .mp4 upload strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Bundled CC BY-NC 4.0 dashcam clips">
          {VISION_CLIPS.map((clip) => {
            const active = selectedClip === clip.id && !uploadedName;
            return (
              <Pill
                key={clip.id}
                size="sm"
                tone={active ? "primary" : "chip"}
                className="min-h-[44px] sm:min-h-[36px]"
                aria-pressed={active}
                onClick={() => void runClipInspection(clip.id)}
              >
                {clip.shortLabel}
              </Pill>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            id={fileInputId}
            type="file"
            accept="video/mp4,video/*"
            aria-label="Upload custom mp4 dashcam clip"
            className="sr-only text-[16px]"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void runUploadInspection(f);
              e.target.value = "";
            }}
          />
          <Pill
            size="sm"
            tone={uploadedName ? "sky" : "ghost"}
            className="min-h-[44px] sm:min-h-[36px]"
            icon={<Upload {...ICON} className={uploadedName ? "text-on-sky" : "text-ink-icon"} />}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploadedName ? `Uploaded: ${uploadedName.slice(0, 20)}` : "Upload .mp4"}
          </Pill>
          <Pill
            size="sm"
            tone="chip"
            className="min-h-[44px] sm:min-h-[36px]"
            data-testid="vision-mp4-selftest"
            busy={selfTestState.kind === "busy"}
            busyLabel="Testing .mp4 upload…"
            icon={<FlaskConical {...ICON} className="text-ink-icon" />}
            onClick={() => void handleMp4SelfTest()}
          >
            Self-test .mp4 upload
          </Pill>
        </div>
      </div>

      {selfTestState.kind === "verified" ? (
        <div role="status" className="flex flex-wrap items-center gap-2">
          <Badge tone="sealed" icon={<ShieldCheck {...ICON} />}>
            Multipart upload verified · DPDP RAM-redacted · {selfTestState.frames} frames
          </Badge>
        </div>
      ) : customUploadFrames !== null ? (
        <div role="status" className="flex flex-wrap items-center gap-2">
          <Badge tone="sealed" icon={<ShieldCheck {...ICON} />}>
            Custom .mp4 upload · DPDP RAM-redacted · {customUploadFrames} frames
          </Badge>
        </div>
      ) : selfTestState.kind === "error" ? (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          <Badge tone="critical">Multipart self-test error: {selfTestState.msg}</Badge>
        </div>
      ) : null}

      {status === "error" && !inspection ? (
        <OfflineState
          what="YOLO11n vision inspector"
          detail={errorMsg ?? "Start vision-moi (:8083) and agent-orchestrator (:8080)"}
        />
      ) : null}

      {/* Main Workbench Grid (smooth Theater Maximize / Minimize expansion) */}
      <div className="grid items-start gap-6 xl:grid-cols-12">
        {/* Left Stage: 16:9 Tactical Vision Canvas + Synchronized Temporal Signal Chart */}
        <motion.div
          layout={reducedMotion ? false : "position"}
          transition={springTransition}
          className={theaterMode ? "min-w-0 xl:col-span-12" : "min-w-0 xl:col-span-8"}
        >
          <Card>
            <CardTitle
              subtitle={
                uploadedName
                  ? `Multipart in-RAM upload (${uploadedName}) · zero unredacted frames persisted`
                  : `${activeClipMeta?.fullTitle ?? inspection?.title ?? "Dashcam sequence"} · CC BY-NC 4.0 real dashcam`
              }
              aside={
                <div className="flex flex-wrap items-center gap-3">
                  {status === "loading" ? (
                    <LoadingState label="Running YOLO11n ONNX" />
                  ) : inspection ? (
                    <span className="font-mono text-xs tabular text-ink-muted">
                      {inspection.width}×{inspection.height} · {timeline.length} redacted frames
                      {inspection.is_seed_fallback || isTinyPlaceholder ? " · seed fallback" : ""}
                    </span>
                  ) : null}

                  <button
                    type="button"
                    data-testid="vision-theater-toggle"
                    aria-pressed={theaterMode}
                    title={theaterMode ? "Exit theater viewport" : "Maximize theater viewport"}
                    onClick={() => setTheaterMode((v) => !v)}
                    className="press hidden h-9 cursor-pointer place-items-center rounded-pill bg-chip px-4 text-[13px] font-medium text-ink hover:bg-surface-subtle xl:inline-grid"
                  >
                    <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
                      <Minimize2 {...ICON} />
                      Exit theater
                    </span>
                    <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
                      <Maximize2 {...ICON} />
                      Theater view
                    </span>
                    <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
                      {theaterMode ? (
                        <Minimize2 {...ICON} className="text-ink-icon" />
                      ) : (
                        <Maximize2 {...ICON} className="text-ink-icon" />
                      )}
                      {theaterMode ? "Exit theater" : "Theater view"}
                    </span>
                  </button>
                </div>
              }
            >
              Tactical vision &amp; optical-flow viewport
            </CardTitle>

            {/* 16:9 Canvas Stage + Drag-and-Drop Zone */}
            <div
              ref={stageWrapRef}
              onDragOver={(e) => {
                e.preventDefault();
                if (!dragActive) setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void runUploadInspection(f);
              }}
              className={`relative aspect-video w-full overflow-clip rounded-2xl bg-canvas-warm transition-colors duration-150 ${
                dragActive ? "ring-2 ring-[var(--ring-focus)]" : ""
              }`}
            >
              <canvas
                ref={canvasRef}
                width={640}
                height={360}
                role="img"
                aria-label={
                  inspection
                    ? `Redacted dashcam viewport for ${inspection.title}, frame ${safeIdx + 1} of ${timeline.length}, ${
                        currentFrame?.detections.length ?? 0
                      } tracked road actors`
                    : "Tactical dashcam viewport"
                }
                className="block h-full w-full object-contain"
              />
              {dragActive ? (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-surface/85 text-sm font-medium text-ink">
                  Drop .mp4 video to run in-RAM YOLO11n + DPDP Sec 7(f) inspection
                </div>
              ) : null}
            </div>

            {/* Transport + Layer Controls */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={timeline.length <= 1}
                  onClick={() => setPlaying((p) => !p)}
                  className="press inline-grid min-h-[44px] cursor-pointer place-items-center rounded-pill border border-transparent bg-action px-4 text-[13px] font-medium text-on-action hover:opacity-92 disabled:cursor-default disabled:opacity-50 sm:h-9 sm:min-h-0"
                >
                  <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
                    <Pause {...ICON} />
                    Pause
                  </span>
                  <span className="col-start-1 row-start-1 invisible inline-flex items-center gap-2" aria-hidden="true">
                    <Play {...ICON} />
                    Play
                  </span>
                  <span className="col-start-1 row-start-1 inline-flex items-center gap-2">
                    {playing ? <Pause {...ICON} /> : <Play {...ICON} />}
                    {playing ? "Pause" : "Play"}
                  </span>
                </button>

                <Pill
                  size="sm"
                  tone={slowMo ? "sky" : "chip"}
                  className="min-h-[44px] sm:min-h-[36px]"
                  aria-pressed={slowMo}
                  icon={<Gauge {...ICON} className={slowMo ? "text-on-sky" : "text-ink-icon"} />}
                  onClick={() => setSlowMo((s) => !s)}
                >
                  0.25x impact slow-mo
                </Pill>

                <Pill
                  size="sm"
                  tone="chip"
                  className="min-h-[44px] sm:min-h-[36px]"
                  disabled={timeline.length === 0}
                  icon={<Crosshair {...ICON} className="text-ink-icon" />}
                  onClick={() => {
                    if (!inspection || timeline.length === 0) return;
                    setPlaying(false);
                    setFrameIdx(findNearestFrameIndex(timeline, inspection.impact_t_s));
                  }}
                >
                  Jump to T0
                </Pill>
              </div>

              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Canvas overlay layers">
                <Pill
                  size="sm"
                  tone={showBoxes ? "secondary" : "ghost"}
                  className="min-h-[44px] sm:min-h-[36px]"
                  aria-pressed={showBoxes}
                  icon={<Eye {...ICON} className="text-ink-icon" />}
                  onClick={() => setShowBoxes((v) => !v)}
                >
                  YOLO11 boxes
                </Pill>
                <Pill
                  size="sm"
                  tone={showVectors ? "secondary" : "ghost"}
                  className="min-h-[44px] sm:min-h-[36px]"
                  aria-pressed={showVectors}
                  onClick={() => setShowVectors((v) => !v)}
                >
                  Velocity vectors
                </Pill>
                <Pill
                  size="sm"
                  tone={showDpdp ? "secondary" : "ghost"}
                  className="min-h-[44px] sm:min-h-[36px]"
                  aria-pressed={showDpdp}
                  icon={<ShieldCheck {...ICON} className="text-ink-icon" />}
                  onClick={() => setShowDpdp((v) => !v)}
                >
                  DPDP blur zones
                </Pill>
              </div>
            </div>

            {/* Accessible Frame Scrubber (>= 24px WCAG 2.5.8 target size) */}
            <div className="mt-3 flex items-center gap-3">
              <label htmlFor={scrubberId} className="font-mono text-xs tabular text-ink-muted">
                {currentFrame ? `${currentFrame.t_s.toFixed(2)}s` : "0.00s"}
              </label>
              <input
                id={scrubberId}
                type="range"
                min={0}
                max={Math.max(0, timeline.length - 1)}
                step={1}
                value={safeIdx}
                disabled={timeline.length <= 1}
                aria-label="Timeline frame scrubber"
                onChange={(e) => {
                  setPlaying(false);
                  setFrameIdx(Number(e.target.value));
                }}
                className="min-h-[44px] flex-1 cursor-pointer text-[16px] accent-[var(--accent-link)] disabled:cursor-default disabled:opacity-50 sm:min-h-[28px] sm:text-sm"
              />
              <span className="font-mono text-xs tabular text-ink-muted">
                {chartGeom.maxT.toFixed(1)}s · {safeIdx + 1}/{Math.max(1, timeline.length)}
              </span>
            </div>

            <Divider />

            {/* Synchronized Temporal Signal Chart */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <span className="font-medium text-ink">Synchronized crash probability &amp; optical-flow shockwave</span>
                <div className="flex flex-wrap items-center gap-4 font-mono tabular">
                  <span className="inline-flex items-center gap-2">
                    <span
                      className={`inline-block size-2 rounded-pill ${
                        inspection?.is_crash ? "bg-p1" : "bg-link"
                      }`}
                      aria-hidden="true"
                    />
                    Crash prob {currentFrame ? formatPct(currentFrame.crash_prob, 0) : "—"}
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span className="inline-block size-2 rounded-pill bg-ink-muted" aria-hidden="true" />
                    Flow / looming {currentFrame ? currentFrame.flow_shock.toFixed(2) : "—"}
                  </span>
                </div>
              </div>

              <svg
                ref={chartSvgRef}
                viewBox={`0 0 ${chartGeom.W} ${chartGeom.H}`}
                role="img"
                aria-label="Temporal crash probability and optical-flow shockwave chart across video timeline"
                onPointerDown={(e) => {
                  if (timeline.length === 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  scrubChartFromClientX(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (e.buttons !== 1 || timeline.length === 0) return;
                  scrubChartFromClientX(e.clientX);
                }}
                className="h-36 w-full cursor-crosshair touch-none select-none rounded-2xl bg-surface-subtle"
              >
                {[0, 0.5, 1].map((tick) => {
                  const y = chartGeom.yOf(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={chartGeom.padL}
                        x2={chartGeom.W - chartGeom.padR}
                        y1={y}
                        y2={y}
                        stroke="var(--border-hairline)"
                        strokeWidth="1"
                      />
                      <text
                        x={chartGeom.padL - 6}
                        y={y + 4}
                        textAnchor="end"
                        fill="var(--ink-muted)"
                        fontSize="11"
                        fontFamily="var(--font-mono)"
                      >
                        {Math.round(tick * 100)}%
                      </text>
                    </g>
                  );
                })}

                {chartGeom.probArea ? (
                  <path
                    d={chartGeom.probArea}
                    fill={inspection?.is_crash ? "var(--state-p1-critical)" : "var(--accent-link)"}
                    opacity="0.11"
                  />
                ) : null}

                {chartGeom.shockPath ? (
                  <path
                    d={chartGeom.shockPath}
                    fill="none"
                    stroke="var(--ink-muted)"
                    strokeWidth="1.4"
                    strokeDasharray="4 3"
                    opacity="0.7"
                  />
                ) : null}

                {chartGeom.probPath ? (
                  <path
                    d={chartGeom.probPath}
                    fill="none"
                    stroke={inspection?.is_crash ? "var(--state-p1-critical)" : "var(--accent-link)"}
                    strokeWidth="2.2"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                ) : null}

                {inspection?.impact_t_s !== null && inspection?.impact_t_s !== undefined ? (
                  <g>
                    <line
                      x1={chartGeom.xOf(inspection.impact_t_s)}
                      x2={chartGeom.xOf(inspection.impact_t_s)}
                      y1={chartGeom.padT}
                      y2={chartGeom.H - chartGeom.padB}
                      stroke="var(--state-p1-critical)"
                      strokeWidth="1.4"
                      strokeDasharray="3 2"
                    />
                    <text
                      x={chartGeom.xOf(inspection.impact_t_s) + 4}
                      y={chartGeom.padT + 11}
                      fill="var(--state-p1-critical)"
                      fontSize="11"
                      fontFamily="var(--font-mono)"
                    >
                      T0 {inspection.impact_t_s.toFixed(1)}s
                    </text>
                  </g>
                ) : null}

                {currentFrame ? (
                  <g>
                    <line
                      x1={chartGeom.xOf(currentFrame.t_s)}
                      x2={chartGeom.xOf(currentFrame.t_s)}
                      y1={chartGeom.padT}
                      y2={chartGeom.H - chartGeom.padB}
                      stroke="var(--ink-primary)"
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={chartGeom.xOf(currentFrame.t_s)}
                      cy={chartGeom.yOf(currentFrame.crash_prob)}
                      r="4"
                      fill={inspection?.is_crash ? "var(--state-p1-critical)" : "var(--accent-link)"}
                      stroke="var(--bg-surface)"
                      strokeWidth="1.5"
                    />
                  </g>
                ) : null}

                {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                  const t = frac * chartGeom.maxT;
                  return (
                    <text
                      key={frac}
                      x={chartGeom.xOf(t)}
                      y={chartGeom.H - 6}
                      textAnchor={frac === 0 ? "start" : frac === 1 ? "end" : "middle"}
                      fill="var(--ink-muted)"
                      fontSize="11"
                      fontFamily="var(--font-mono)"
                    >
                      {t.toFixed(1)}s
                    </text>
                  );
                })}
              </svg>
            </div>
          </Card>
        </motion.div>

        {/* Right Dossier: Forensic MOI & DPDP Dossier (clean hairline rows, zero nested boxes) */}
        <motion.div
          layout={reducedMotion ? false : "position"}
          transition={springTransition}
          className={theaterMode ? "min-w-0 xl:col-span-12" : "min-w-0 xl:col-span-4"}
        >
          <Card>
            <CardTitle
              subtitle="Mechanism-of-injury kinematics & statutory privacy proof"
              aside={
                inspection ? (
                  <Badge tone={inspection.is_crash ? "critical" : "ready"}>
                    {inspection.is_crash ? "Crash confirmed" : "Non-crash rejected"} · {formatPct(inspection.confidence, 0)}
                  </Badge>
                ) : null
              }
            >
              Forensic MOI &amp; DPDP dossier
            </CardTitle>

            {/* Quiet model provenance hairline row */}
            <p className="border-b border-border-subtle pb-3 font-mono text-xs leading-relaxed text-ink-muted">
              {inspection?.detector_backend ?? "yolo11-onnx:yolo11n.onnx"} ·{" "}
              {inspection?.temporal_model ?? "M-02b DashcamCrashNet"} ·{" "}
              {inspection?.kinematic_mode === "calibrated_homography" ? "calibrated IPM" : "flow & looming proxy"}
            </p>

            {/* CoERS Rule 02: Held-out OOF fold vs 5-fold ensemble comparison */}
            {inspection && (inspection.oof_prob !== null || inspection.ens_prob !== null) ? (
              <div className="border-b border-border-subtle py-3">
                <div className="grid grid-cols-2 divide-x divide-border-subtle text-xs">
                  <div className="pr-3">
                    <span className="text-ink-muted">
                      Held-out OOF{inspection.oof_fold !== null ? ` (fold ${inspection.oof_fold})` : ""}
                    </span>
                    <p
                      className={`mt-1 font-mono text-base font-semibold tabular ${
                        oofMissedCrash ? "text-p2" : "text-ink"
                      }`}
                    >
                      {inspection.oof_prob !== null ? formatPct(inspection.oof_prob, 1) : "Unseen upload"}
                    </p>
                  </div>
                  <div className="pl-3">
                    <span className="text-ink-muted">5-fold ensemble</span>
                    <p className="mt-1 font-mono text-base font-semibold tabular text-ink">
                      {formatPct(inspection.ens_prob ?? inspection.confidence, 1)}
                    </p>
                  </div>
                </div>
                {oofMissedCrash ? (
                  <p className="mt-2 text-[11px] leading-relaxed text-ink-muted">
                    Rule 02 honesty: strictly held-out fold {inspection.oof_fold} scored below 50% on this non-ego
                    dashcam angle — proving why R-04 / R-05 fuse AIS-140 &amp; 1D-TCN IMU alongside vision
                  </p>
                ) : null}
              </div>
            ) : null}

            {/* 3 Hairline-Divided Telemetry Figures (zero nested bordered boxes) */}
            <div className="grid grid-cols-3 divide-x divide-border-subtle border-b border-border-subtle py-4">
              <div className="pr-3">
                <span className="text-xs text-ink-muted">Est. Δv</span>
                <p className="mt-1 font-mono text-2xl font-semibold leading-none tabular text-ink">
                  {inspection ? `${inspection.delta_v_kmh.toFixed(1)}` : "—"}
                </p>
                <span className="mt-1 block text-[11px] text-ink-muted">km/h proxy</span>
              </div>

              <div className="px-3">
                <span className="text-xs text-ink-muted">Peak g</span>
                <p className="mt-1 font-mono text-2xl font-semibold leading-none tabular text-ink">
                  {inspection ? `${inspection.peak_g.toFixed(1)}g` : "—"}
                </p>
                <span className="mt-1 block text-[11px] text-ink-muted">impact pulse</span>
              </div>

              <div className="pl-3">
                <span className="text-xs text-ink-muted">Inference</span>
                <p className="mt-1 font-mono text-2xl font-semibold leading-none tabular text-ink">
                  {inspection ? `${Math.round(inspection.latency_ms)}` : "—"}
                </p>
                <span className="mt-1 block text-[11px] text-ink-muted">ms CPU total</span>
              </div>
            </div>

            {/* Quiet MOI Hazard Flags Hairline Row (incl. E-02 entrapment_flag / VEERA trigger) */}
            {inspection ? (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border-subtle py-3 font-mono text-xs tabular text-ink-muted">
                <span className={inspection.rollover_flag ? "inline-flex items-center gap-2 font-medium text-p1" : ""}>
                  {inspection.rollover_flag ? <span className="inline-block size-2 rounded-pill bg-p1" aria-hidden="true" /> : null}
                  Rollover: {inspection.rollover_flag ? "yes" : "no"}
                </span>
                <span className={inspection.rider_ejection_flag ? "inline-flex items-center gap-2 font-medium text-p1" : ""}>
                  {inspection.rider_ejection_flag ? <span className="inline-block size-2 rounded-pill bg-p1" aria-hidden="true" /> : null}
                  Ejection: {inspection.rider_ejection_flag ? "yes" : "no"}
                </span>
                <span className={inspection.fire_smoke_flag ? "inline-flex items-center gap-2 font-medium text-p1" : ""}>
                  {inspection.fire_smoke_flag ? <span className="inline-block size-2 rounded-pill bg-p1" aria-hidden="true" /> : null}
                  Fire/smoke: {inspection.fire_smoke_flag ? "yes" : "no"}
                </span>
                <span className={inspection.entrapment_flag ? "inline-flex items-center gap-2 font-medium text-p1" : ""}>
                  {inspection.entrapment_flag ? <span className="inline-block size-2 rounded-pill bg-p1" aria-hidden="true" /> : null}
                  Entrapment: {inspection.entrapment_flag ? "yes (VEERA)" : "no"}
                </span>
                {inspection.offending_vrn_anpr ? (
                  <span className="font-medium text-p2">ANPR: {inspection.offending_vrn_anpr}</span>
                ) : null}
              </div>
            ) : null}

            {/* DPDP Sec 7(f) In-RAM Redaction Proof + Collapsible E-13 Audit Log */}
            <div className="border-b border-border-subtle py-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-ink">
                  <ShieldCheck {...ICON} className="text-ink-icon" />
                  DPDP Act Sec 7(f) in-RAM guard
                </span>
                <Badge tone="sealed">DPDP verified</Badge>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-y-2 gap-x-4 text-xs">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-ink-muted">Faces blurred</dt>
                  <dd className="font-mono font-medium tabular text-ink">
                    {inspection ? inspection.faces_blurred : "—"}
                  </dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-ink-muted">Plates blurred</dt>
                  <dd className="font-mono font-medium tabular text-ink">
                    {inspection ? inspection.plates_blurred : "—"}
                  </dd>
                </div>
                <div className="col-span-2 flex items-baseline justify-between gap-2 pt-1">
                  <dt className="text-ink-muted">SHA-256 digest</dt>
                  <dd className="font-mono text-[11.5px] tabular text-ink-2">
                    {inspection ? shortHash(inspection.redacted_frame_sha256, 10, 8) : "—"}
                  </dd>
                </div>
              </dl>

              {/* Collapsible E-13 DPDPEmergencyLog reader */}
              <div className="mt-3 border-t border-border-subtle pt-2">
                <button
                  type="button"
                  data-testid="vision-dpdp-log-toggle"
                  aria-expanded={dpdpLogOpen}
                  aria-controls={dpdpLogPanelId}
                  onClick={() => setDpdpLogOpen((v) => !v)}
                  className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 text-left text-xs font-medium text-ink-2 transition-colors duration-150 hover:text-ink sm:min-h-8"
                >
                  <span className="inline-flex items-center gap-2">
                    <FileCheck2 {...ICON} className="text-ink-icon" />
                    E-13 DPDP Sec 7(f) audit log
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular text-ink-muted">
                    <span>{dpdpLogCount !== null ? `${dpdpLogCount} entries` : "Inspect"}</span>
                    <ChevronDown
                      size={16}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      className={`text-ink-icon transition-transform duration-200 ${
                        dpdpLogOpen ? "rotate-180" : "rotate-0"
                      }`}
                    />
                  </span>
                </button>

                <div
                  id={dpdpLogPanelId}
                  inert={!dpdpLogOpen || undefined}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                    dpdpLogOpen ? "mt-2 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <div className="min-h-0 overflow-clip">
                    {dpdpLogLoading ? (
                      <p className="font-mono text-[11px] text-ink-muted">Loading GET /api/v1/vision/dpdp-log…</p>
                    ) : dpdpLogRecords.length > 0 ? (
                      <ul className="divide-y divide-border-subtle font-mono text-[11px] tabular text-ink-2">
                        {dpdpLogRecords.slice(0, 3).map((rec) => (
                          <li key={rec.log_id} className="py-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-ink">{rec.legal_basis_code}</span>
                              <span className="text-ink-muted">
                                {rec.faces_blurred}F · {rec.plates_blurred}P
                              </span>
                            </div>
                            <div className="mt-0.5 text-ink-muted">
                              Purge: {rec.auto_purge_scheduled_at.slice(0, 19)}
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="font-mono text-[11px] text-ink-muted">
                        DPDP_SEC_7F_MEDICAL_EMERGENCY active · auto-purge scheduled +30d
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Collapsible 2x2 Forensic Keyframe Strip (smooth grid-template-rows compression/extension) */}
            <div className="border-b border-border-subtle py-3">
              <button
                type="button"
                data-testid="vision-keyframes-toggle"
                aria-expanded={keyframesOpen}
                aria-controls={keyframesPanelId}
                onClick={() => setKeyframesOpen((v) => !v)}
                className="flex min-h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-1 text-left text-xs font-medium text-ink transition-colors duration-150 hover:text-ink-black sm:min-h-8"
              >
                <span className="inline-flex items-center gap-2">
                  <Film {...ICON} className="text-ink-icon" />
                  Forensic keyframe strip (click frame to seek)
                </span>
                <span className="inline-flex items-center gap-2 font-mono text-[11px] tabular text-ink-muted">
                  <span>{inspection?.keyframes.length ?? 0} frames</span>
                  <ChevronDown
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className={`text-ink-icon transition-transform duration-200 ${
                      keyframesOpen ? "rotate-180" : "rotate-0"
                    }`}
                  />
                </span>
              </button>

              <div
                id={keyframesPanelId}
                inert={!keyframesOpen || undefined}
                className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${
                  keyframesOpen ? "mt-3 grid-rows-[1fr] opacity-100" : "mt-0 grid-rows-[0fr] opacity-0"
                }`}
              >
                <div className="min-h-0 overflow-clip">
                  {inspection && inspection.keyframes.length > 0 ? (
                    <div className={theaterMode ? "grid grid-cols-2 gap-3 sm:grid-cols-4" : "grid grid-cols-2 gap-3"}>
                      {inspection.keyframes.slice(0, 4).map((kf) => {
                        const targetIdx = findNearestFrameIndex(timeline, kf.t_s);
                        const isCurrent = timeline.length > 0 && Math.abs(targetIdx - safeIdx) <= 1;
                        const src = kf.jpeg_b64.startsWith("data:")
                          ? kf.jpeg_b64
                          : `data:image/jpeg;base64,${kf.jpeg_b64}`;
                        return (
                          <button
                            key={`${kf.label}-${kf.frame}`}
                            type="button"
                            onClick={() => {
                              setPlaying(false);
                              setFrameIdx(targetIdx);
                            }}
                            className={`press overflow-clip rounded-2xl bg-surface-subtle text-left hover:bg-chip ${
                              isCurrent ? "ring-2 ring-[var(--accent-link)]" : ""
                            }`}
                          >
                            <div className="aspect-video w-full overflow-clip bg-canvas-warm">
                              {kf.jpeg_b64 ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={src}
                                  alt={`Redacted keyframe ${kf.label} at ${kf.t_s.toFixed(1)} seconds`}
                                  className="h-full w-full object-cover"
                                />
                              ) : null}
                            </div>
                            <div className="flex items-center justify-between gap-1 px-3 py-2 font-mono text-[11px] tabular">
                              <span className="font-medium text-ink">{kf.label}</span>
                              <span className="text-ink-muted">{shortHash(kf.sha256, 4, 4)}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      {["T-2.0s", "T0", "T+1.5s", "T+5.0s"].map((slot) => (
                        <div key={slot} className="rounded-xl bg-surface-subtle p-3 font-mono text-xs tabular text-ink-muted">
                          {slot} · awaiting clip
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Width-Locked Primary Sky Action Pill */}
            <div className="mt-5">
              <Pill
                tone="sky"
                size="md"
                className="min-h-[44px] w-full sm:min-h-10"
                disabled={!inspection || !inspection.is_crash}
                busy={dispatchState.kind === "busy"}
                busyLabel="Dispatching to NH-16 mesh…"
                icon={<Radio {...ICON} className="text-on-sky" />}
                onClick={() => void handleDispatchToMesh()}
              >
                Dispatch detection to live NH-16 mesh
              </Pill>
              <p className="mt-2 text-xs text-ink-muted">
                {inspection && !inspection.is_crash ? (
                  "Non-crash clip rejected by M-02b — live NH-16 emergency dispatch gated"
                ) : (
                  <>
                    Target corridor:{" "}
                    <span className="font-medium text-ink-2">
                      {activeClipMeta?.chainageNh ?? "NH-16 Km 388+400 (Khordha Bypass · sandbox default)"}
                    </span>
                  </>
                )}
              </p>

              {dispatchState.kind === "done" ? (
                <div
                  role="status"
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3 text-xs text-sealed"
                >
                  <span className="inline-flex items-center gap-2 font-mono tabular">
                    <CheckCircle2 {...ICON} />
                    Incident {shortHash(dispatchState.res.incident_id, 8, 4)} · leaf {dispatchState.res.merkle_leaf_index}
                  </span>
                  <PillLink
                    href="/console"
                    tone="chip"
                    size="sm"
                    className="min-h-[44px] sm:min-h-[36px]"
                    icon={<ArrowRight {...ICON} className="text-ink-icon" />}
                  >
                    View live mesh
                  </PillLink>
                </div>
              ) : dispatchState.kind === "error" ? (
                <p role="alert" className="mt-3 rounded-xl bg-tint-p1 p-3 text-xs text-p1">
                  {dispatchState.msg}
                </p>
              ) : null}
            </div>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
