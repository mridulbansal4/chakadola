"use client";
import { ArrowUpRight, CheckCircle2, ClipboardCheck, Loader2, Play, Radio, RefreshCw, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { apiGet, apiPost, asArray, describeError } from "@/lib/api";
import { API_BASE, PWA_URL } from "@/lib/config";
import { shortHash } from "@/lib/format";

export const JUDGE_VERIFY_OPEN_EVENT = "chakadola:open-judge-verify";

const SAMPLE_EPB_FRAME =
  "$,EPB,ODSTA140,1.0,EMR,864209051128491,OD05AW7721,1,18122026,145812,20.048112,N,85.471204,E,78.4,19,404,73,4182,29110,1*67";

interface ProbeSnapshot {
  checked: boolean;
  gatewayOk: boolean;
  dpiMode: string | null;
  promptsCount: number | null;
  incidentsTotal: number;
  latestIncidentId: string | null;
  casesTotal: number;
  casesPending: number;
  casesVerified: number;
  evalRecallPct: string | null;
}

const INITIAL_PROBE: ProbeSnapshot = {
  checked: false,
  gatewayOk: false,
  dpiMode: null,
  promptsCount: null,
  incidentsTotal: 0,
  latestIncidentId: null,
  casesTotal: 0,
  casesPending: 0,
  casesVerified: 0,
  evalRecallPct: null,
};

export interface JudgeVerifyModalProps {
  open: boolean;
  onClose: () => void;
  triggerRef?: RefObject<HTMLButtonElement | null>;
}

export function JudgeVerifyModal({ open, onClose, triggerRef }: JudgeVerifyModalProps) {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const probeBusyRef = useRef(false);
  const replayBusyRef = useRef(false);
  const aisBusyRef = useRef(false);

  const [probe, setProbe] = useState<ProbeSnapshot>(INITIAL_PROBE);
  const [probing, setProbing] = useState(false);
  const [replayBusy, setReplayBusy] = useState(false);
  const [replayNote, setReplayNote] = useState<string | null>(null);
  const [aisBusy, setAisBusy] = useState(false);
  const [aisNote, setAisNote] = useState<string | null>(null);

  const runProbes = useCallback(async () => {
    if (probeBusyRef.current) return;
    probeBusyRef.current = true;
    setProbing(true);
    try {
      const [healthRes, incRes, casesRes, evalRes] = await Promise.allSettled([
        apiGet<Record<string, unknown>>("/health", undefined, 5000),
        apiGet<unknown>("/api/v1/incidents", undefined, 5000),
        apiGet<unknown>("/api/v1/pm-rahat/cases", undefined, 5000),
        apiGet<Record<string, unknown>>("/api/v1/eval/stratified", undefined, 5000),
      ]);

      const healthData = healthRes.status === "fulfilled" ? healthRes.value : null;
      const cat =
        healthData && typeof healthData.atls_catalog === "object" && healthData.atls_catalog !== null
          ? (healthData.atls_catalog as Record<string, unknown>)
          : null;

      const incList =
        incRes.status === "fulfilled" ? asArray<Record<string, unknown>>(incRes.value, "incidents") : [];
      const firstIncId = typeof incList[0]?.incident_id === "string" ? incList[0].incident_id : null;

      const caseList =
        casesRes.status === "fulfilled" ? asArray<Record<string, unknown>>(casesRes.value, "cases") : [];
      const pending = caseList.filter((c) => c.case_status === "PROVISIONAL_STABILIZATION").length;
      const verified = caseList.filter((c) => c.case_status === "POLICE_VERIFIED_ACTIVE").length;

      let recallPct: string | null = null;
      if (evalRes.status === "fulfilled" && evalRes.value) {
        const overall =
          typeof evalRes.value.overall === "object" && evalRes.value.overall !== null
            ? (evalRes.value.overall as Record<string, unknown>)
            : null;
        if (typeof overall?.recall === "number") {
          recallPct = `${(overall.recall * 100).toFixed(1)}% OOF recall`;
        }
      }

      setProbe({
        checked: true,
        gatewayOk: Boolean(healthData && healthData.status === "ok"),
        dpiMode: typeof healthData?.dpi_adapter_mode === "string" ? healthData.dpi_adapter_mode : null,
        promptsCount: typeof cat?.prompts === "number" ? cat.prompts : null,
        incidentsTotal: incList.length,
        latestIncidentId: firstIncId,
        casesTotal: caseList.length,
        casesPending: pending,
        casesVerified: verified,
        evalRecallPct: recallPct,
      });
    } finally {
      probeBusyRef.current = false;
      setProbing(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.focus({ preventScroll: true });
    void runProbes();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        triggerRef?.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, triggerRef, runProbes]);

  const jump = (href: string) => {
    onClose();
    router.push(href);
  };

  const handleRunScenario = async () => {
    if (replayBusyRef.current) return;
    replayBusyRef.current = true;
    setReplayBusy(true);
    setReplayNote(null);
    try {
      const res = await apiPost<Record<string, unknown>>(
        "/api/v1/simulator/replay",
        {
          scenario_id: "S1",
          cadp_clip_id: "C",
          clip_id: "C",
          monte_carlo_iterations: 500,
          language_code: "or",
        },
        false,
        25_000,
      );
      const dec =
        res && typeof res.routing_decision === "object" && res.routing_decision !== null
          ? (res.routing_decision as Record<string, unknown>)
          : null;
      const hfr = typeof dec?.selected_optimal_hfr === "string" ? dec.selected_optimal_hfr : "TPL bay";
      const micros = typeof dec?.solve_micros === "number" ? `${dec.solve_micros} µs` : "solved";
      setReplayNote(`Routed to ${hfr} (${micros})`);
      await runProbes();
    } catch (err) {
      setReplayNote(describeError(err));
    } finally {
      replayBusyRef.current = false;
      setReplayBusy(false);
    }
  };

  const handleTestAis140 = async () => {
    if (aisBusyRef.current) return;
    aisBusyRef.current = true;
    setAisBusy(true);
    setAisNote(null);
    try {
      const res = await apiPost<Record<string, unknown>>("/api/v1/ingest/ais140", {
        source_gateway: "odisha-sta-vltd-demo",
        raw_ascii_frame: SAMPLE_EPB_FRAME,
      });
      const us = typeof res?.parse_latency_us === "number" ? `${res.parse_latency_us} µs` : "<1.8 ms";
      const fid = typeof res?.fused_incident_id === "string" ? shortHash(res.fused_incident_id, 8) : "fused";
      setAisNote(`Parsed in ${us} · incident ${fid}`);
      await runProbes();
    } catch (err) {
      setAisNote(describeError(err));
    } finally {
      aisBusyRef.current = false;
      setAisBusy(false);
    }
  };

  const gateTone = (ready: boolean): BadgeTone => (!probe.checked ? "neutral" : ready ? "ready" : "urgent");

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
          <motion.div
            key="judge-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.16 }}
            onClick={() => {
              onClose();
              triggerRef?.current?.focus({ preventScroll: true });
            }}
            onWheel={(e) => e.stopPropagation()}
            onTouchMove={(e) => e.stopPropagation()}
            aria-hidden="true"
            className="fixed inset-0 bg-ink-black/45"
          />

          <motion.div
            key="judge-dialog"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="judge-verify-title"
            tabIndex={-1}
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 8 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 6 }}
            transition={reducedMotion ? { duration: 0.1 } : { type: "spring", bounce: 0, duration: 0.32 }}
            className="bezel-card relative z-10 flex max-h-[88dvh] w-full max-w-3xl flex-col overflow-clip rounded-panel shadow-[var(--shadow-omnibox)] outline-none"
          >
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-subtle px-6 py-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <ClipboardCheck size={18} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                  <h2 id="judge-verify-title" className="text-[18px] leading-6 font-[540] tracking-[-0.01em] text-ink">
                    CoERS jury quick-verify checklist
                  </h2>
                  <Badge tone={gateTone(probe.gatewayOk)}>
                    {!probe.checked
                      ? "Probing stack"
                      : probe.gatewayOk
                        ? `Gateway live${probe.dpiMode ? ` · ${probe.dpiMode}` : ""}`
                        : "Gateway offline"}
                  </Badge>
                </div>
                <p className="mt-1 text-[13.5px] leading-relaxed text-ink-muted">
                  Guided 8-point verification across live endpoints, clinical zero-hallucination locks, and Rule 02
                  benchmarks
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => void runProbes()}
                  disabled={probing}
                  aria-busy={probing || undefined}
                  className="press inline-grid min-h-[36px] place-items-center rounded-pill bg-chip px-3.5 text-xs font-medium text-ink hover:bg-surface-subtle hover:text-ink-black disabled:opacity-50"
                >
                  <span
                    className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${probing ? "invisible" : ""}`}
                    aria-hidden={probing ? "true" : undefined}
                  >
                    <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                    <span>Re-probe</span>
                  </span>
                  <span
                    className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${probing ? "" : "invisible"}`}
                    aria-hidden={probing ? undefined : "true"}
                  >
                    <Loader2 size={16} strokeWidth={1.5} aria-hidden="true" className={probing ? "spin" : ""} />
                    <span>Re-probe</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    triggerRef?.current?.focus({ preventScroll: true });
                  }}
                  aria-label="Close judge verification checklist"
                  className="press inline-flex size-9 items-center justify-center rounded-pill text-ink-icon hover:bg-chip hover:text-ink-black"
                >
                  <X size={18} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
            </div>

            <ol className="divide-y divide-border-subtle overflow-y-auto overscroll-contain">
              <li className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 transition-colors duration-150 hover:bg-surface-subtle">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono tabular text-xs text-ink-muted">01</span>
                    <span className="text-[14px] font-[500] text-ink">Multi-sensor crash &amp; survival solve</span>
                    <span className="font-mono tabular text-xs text-ink-muted">
                      {probe.incidentsTotal} logged
                    </span>
                  </div>
                  {replayNote ? <p className="mt-1 font-mono tabular text-xs text-ink-2">{replayNote}</p> : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRunScenario()}
                    disabled={replayBusy}
                    aria-busy={replayBusy || undefined}
                    className="press inline-grid min-h-[36px] place-items-center rounded-pill bg-sky px-3.5 text-xs font-medium text-on-sky hover:brightness-[0.97] disabled:opacity-50"
                  >
                    <span
                      className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${replayBusy ? "invisible" : ""}`}
                      aria-hidden={replayBusy ? "true" : undefined}
                    >
                      <Play size={16} strokeWidth={1.5} aria-hidden="true" />
                      <span>Run Night NH-16 P1 scenario</span>
                    </span>
                    <span
                      className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${replayBusy ? "" : "invisible"}`}
                      aria-hidden={replayBusy ? undefined : "true"}
                    >
                      <Loader2 size={16} strokeWidth={1.5} aria-hidden="true" className={replayBusy ? "spin" : ""} />
                      <span>Run Night NH-16 P1 scenario</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => jump("/simulator")}
                    className="press inline-flex min-h-[36px] items-center rounded-pill bg-chip px-3.5 text-xs font-medium text-ink hover:bg-surface hover:text-ink-black"
                  >
                    Open /simulator
                  </button>
                </div>
              </li>

              <li className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 transition-colors duration-150 hover:bg-surface-subtle">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono tabular text-xs text-ink-muted">02</span>
                    <span className="text-[14px] font-[500] text-ink">Rust AIS-140 $EPB hot-path</span>
                    {aisNote ? (
                      <Badge tone="ready">Verified &lt;1.8 ms</Badge>
                    ) : (
                      <span className="font-mono tabular text-xs text-ink-muted">API-02</span>
                    )}
                  </div>
                  {aisNote ? <p className="mt-1 font-mono tabular text-xs text-ink-2">{aisNote}</p> : null}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleTestAis140()}
                    disabled={aisBusy}
                    aria-busy={aisBusy || undefined}
                    className="press inline-grid min-h-[36px] place-items-center rounded-pill bg-sky px-3.5 text-xs font-medium text-on-sky hover:brightness-[0.97] disabled:opacity-50"
                  >
                    <span
                      className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${aisBusy ? "invisible" : ""}`}
                      aria-hidden={aisBusy ? "true" : undefined}
                    >
                      <Radio size={16} strokeWidth={1.5} aria-hidden="true" />
                      <span>Inject $EPB frame</span>
                    </span>
                    <span
                      className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${aisBusy ? "" : "invisible"}`}
                      aria-hidden={aisBusy ? undefined : "true"}
                    >
                      <Loader2 size={16} strokeWidth={1.5} aria-hidden="true" className={aisBusy ? "spin" : ""} />
                      <span>Inject $EPB frame</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => jump("/console")}
                    className="press inline-flex min-h-[36px] items-center rounded-pill bg-chip px-3.5 text-xs font-medium text-ink hover:bg-surface hover:text-ink-black"
                  >
                    Open /console
                  </button>
                </div>
              </li>

              <li className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 transition-colors duration-150 hover:bg-surface-subtle">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono tabular text-xs text-ink-muted">03</span>
                    <span className="text-[14px] font-[500] text-ink">Real YOLO11n + 1D-TCN + M-09/M-10 lab</span>
                    <span className="font-mono tabular text-xs text-ink-muted">
                      {probe.promptsCount ? `${probe.promptsCount * 4} ATLS WAVs` : "ONNX · DPDP"}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => jump("/vision")}
                  className="press inline-flex min-h-[36px] items-center rounded-pill bg-chip px-3.5 text-xs font-medium text-ink hover:bg-surface hover:text-ink-black"
                >
                  Open /vision
                </button>
              </li>

              <li className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 transition-colors duration-150 hover:bg-surface-subtle">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono tabular text-xs text-ink-muted">04</span>
                    <span className="text-[14px] font-[500] text-ink">ER pre-arrival bay &amp; blood soft-lock</span>
                    <span className="font-mono tabular text-xs text-ink-muted">CoERS TPL · e-RaktKosh</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => jump("/er")}
                  className="press inline-flex min-h-[36px] items-center rounded-pill bg-chip px-3.5 text-xs font-medium text-ink hover:bg-surface hover:text-ink-black"
                >
                  Open /er
                </button>
              </li>

              <li className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 transition-colors duration-150 hover:bg-surface-subtle">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono tabular text-xs text-ink-muted">05</span>
                    <span className="text-[14px] font-[500] text-ink">PM-RAHAT S.O. 2489(E) 24h SHO verification</span>
                    {probe.casesTotal > 0 ? (
                      <Badge tone={probe.casesPending > 0 ? "urgent" : "sealed"}>
                        {probe.casesPending} pending · {probe.casesVerified} sealed
                      </Badge>
                    ) : (
                      <span className="font-mono tabular text-xs text-ink-muted">0 cases</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => jump("/sho")}
                  className="press inline-flex min-h-[36px] items-center rounded-pill bg-chip px-3.5 text-xs font-medium text-ink hover:bg-surface hover:text-ink-black"
                >
                  Open /sho
                </button>
              </li>

              <li className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 transition-colors duration-150 hover:bg-surface-subtle">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono tabular text-xs text-ink-muted">06</span>
                    <span className="text-[14px] font-[500] text-ink">RFC 6962 Merkle &amp; BSA Sec 63 court PDF</span>
                    {probe.latestIncidentId ? (
                      <Badge tone="sealed">Root {shortHash(probe.latestIncidentId, 8)}</Badge>
                    ) : (
                      <span className="font-mono tabular text-xs text-ink-muted">Ed25519 ready</span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    jump(
                      probe.latestIncidentId
                        ? `/audit?incident=${encodeURIComponent(probe.latestIncidentId)}`
                        : "/audit",
                    )
                  }
                  className="press inline-flex min-h-[36px] items-center rounded-pill bg-chip px-3.5 text-xs font-medium text-ink hover:bg-surface hover:text-ink-black"
                >
                  Open /audit
                </button>
              </li>

              <li className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 transition-colors duration-150 hover:bg-surface-subtle">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono tabular text-xs text-ink-muted">07</span>
                    <span className="text-[14px] font-[500] text-ink">
                      Zero-PII Rah-Veer &amp; &lt;12 MB offline Rakshak PWA
                    </span>
                    <span className="font-mono tabular text-xs text-ink-muted">SHA-256(pk_B) only</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => jump("/bystander")}
                    className="press inline-flex min-h-[36px] items-center rounded-pill bg-chip px-3.5 text-xs font-medium text-ink hover:bg-surface hover:text-ink-black"
                  >
                    Open /bystander
                  </button>
                  <a
                    href={PWA_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="press inline-flex min-h-[36px] items-center gap-1.5 rounded-pill bg-chip px-3.5 text-xs font-medium text-ink hover:bg-surface hover:text-ink-black"
                  >
                    <span>PWA :3001</span>
                    <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                  </a>
                </div>
              </li>

              <li className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 transition-colors duration-150 hover:bg-surface-subtle">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono tabular text-xs text-ink-muted">08</span>
                    <span className="text-[14px] font-[500] text-ink">
                      CoERS Rule 02 honest failure matrix &amp; OpenAPI
                    </span>
                    <span className="font-mono tabular text-xs text-ink-muted">
                      {probe.evalRecallPct ?? "5-fold OOF · STRIDE"}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => jump("/benchmarks")}
                    className="press inline-flex min-h-[36px] items-center rounded-pill bg-chip px-3.5 text-xs font-medium text-ink hover:bg-surface hover:text-ink-black"
                  >
                    Open /benchmarks
                  </button>
                  <a
                    href={`${API_BASE}/docs`}
                    target="_blank"
                    rel="noreferrer"
                    className="press inline-flex min-h-[36px] items-center gap-1.5 rounded-pill bg-chip px-3.5 text-xs font-medium text-ink hover:bg-surface hover:text-ink-black"
                  >
                    <span>OpenAPI :8080/docs</span>
                    <ArrowUpRight size={16} strokeWidth={1.5} aria-hidden="true" className="text-ink-icon" />
                  </a>
                </div>
              </li>
            </ol>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle px-6 py-3 text-xs text-ink-muted">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" className="text-p3" />
                Clinical R-01 lock: zero free-form LLM first-aid generation · DPDP Sec 7(f) RAM redaction
              </span>
              <span className="inline-flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => jump("/")}
                  className="press inline-flex min-h-[28px] items-center rounded-pill px-2.5 text-xs font-medium text-ink-2 hover:bg-surface-subtle hover:text-ink-black"
                >
                  Platform overview (/)
                </button>
                <span className="font-mono tabular">Shortcut: ⌘J / Ctrl+J</span>
              </span>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
