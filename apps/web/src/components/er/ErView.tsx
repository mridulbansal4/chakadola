"use client";
import {
  Activity,
  BedDouble,
  Brain,
  ChevronDown,
  Droplets,
  HeartPulse,
  ScanLine,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo } from "react";
import type { SseEnvelope } from "@chakadola/shared-schemas";
import { Badge } from "@/components/ui/Badge";
import { PageHeading } from "@/components/ui/Card";
import { useLive } from "@/components/live/LiveProvider";
import { useApi } from "@/hooks/use-api";
import { asArray } from "@/lib/api";
import { capabilityOf, CAPABILITY_LABEL } from "@/lib/hospitals";
import { formatTplTier, pickInitialErHospital, resolveFacilityBlood } from "./er-helpers";
import { BloodUhiDrawer } from "./BloodUhiDrawer";
import { HeartbeatPanel } from "./HeartbeatPanel";
import { IncomingPanel } from "./IncomingPanel";

type Obj = Record<string, unknown>;
const s = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : undefined);

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const PRIMARY_HFR_PILLS = [
  { hfr_id: "IN0410000001", short: "SCB Cuttack" },
  { hfr_id: "IN0410000009", short: "AIIMS Bhubaneswar" },
  { hfr_id: "IN0410000022", short: "IMS & SUM" },
  { hfr_id: "IN0410000015", short: "Capital Hospital" },
  { hfr_id: "IN0410000182", short: "DHH Khordha" },
  { hfr_id: "IN0410000214", short: "Tangi CHC" },
] as const;

const PRIMARY_SET = new Set<string>(PRIMARY_HFR_PILLS.map((p) => p.hfr_id));

export function ErView() {
  const { hospitals, state } = useLive();
  const incidentsApi = useApi<unknown>("/api/v1/incidents", 15000);
  const params = useSearchParams();
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  const inboundCounts = useMemo(() => {
    const perHfr = new Map<string, Set<string>>();
    const add = (targetHfr: string | undefined, iid: string | undefined) => {
      if (!targetHfr || !iid) return;
      let bucket = perHfr.get(targetHfr);
      if (!bucket) {
        bucket = new Set<string>();
        perHfr.set(targetHfr, bucket);
      }
      bucket.add(iid);
    };

    for (const ev of state.prealerts) {
      const p = ev.payload as Obj;
      add(s(p.hfr_id), ev.incident_id ?? s(p.incident_id));
    }
    for (const ev of state.events as SseEnvelope[]) {
      if (ev.type !== "route.decided") continue;
      const p = ev.payload as Obj;
      const iid = ev.incident_id ?? s(p.incident_id);
      add(s(p.selected_optimal_hfr) ?? s(p.selected_hfr), iid);
      add(s(p.stabilize_pitstop_hfr), iid);
    }
    for (const [iid, rt] of Object.entries(state.routes)) {
      const p = rt.decision as Obj;
      add(s(p.selected_optimal_hfr) ?? s(p.selected_hfr), iid);
      add(s(p.stabilize_pitstop_hfr), iid);
    }
    for (const row of asArray<Obj>(incidentsApi.data, "incidents")) {
      const iid = s(row.incident_id);
      add(s(row.selected_optimal_hfr) ?? s(row.selected_hfr), iid);
      add(s(row.stabilize_pitstop_hfr), iid);
    }

    const counts = new Map<string, number>();
    for (const [k, set] of perHfr.entries()) {
      counts.set(k, set.size);
    }
    return counts;
  }, [incidentsApi.data, state.events, state.prealerts, state.routes]);

  const pinnedHfr = params.get("hfr");
  const hfr = pickInitialErHospital(pinnedHfr, hospitals, inboundCounts);
  const h = hospitals.find((x) => x.hfr_id === hfr) ?? hospitals[0];
  if (!h) return null;

  const cap = capabilityOf(h);
  const blood = resolveFacilityBlood(h);
  const isChc = h.tpl_tier === "LEVEL_4_CHC";
  const autoOpenBlood = params.get("blood") === "1" || params.get("blood") === "true";
  const overflowHospitals = hospitals.filter((x) => !PRIMARY_SET.has(x.hfr_id));
  const isOverflowSelected = !PRIMARY_SET.has(h.hfr_id);

  const selectFacility = (nextHfr: string) => {
    if (!nextHfr) return;
    router.replace(`/er?hfr=${encodeURIComponent(nextHfr)}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="ER trauma desk"
        lede="15-minute pre-arrival kinematic MOI, deterministic ATLS triage, O-negative soft-locks, and shift TPL heartbeat"
      >
        <Badge tone={cap === "ready" ? "ready" : cap === "degraded" ? "urgent" : "critical"}>
          {CAPABILITY_LABEL[cap]}
        </Badge>
        <span className="font-mono text-xs text-ink-muted">{formatTplTier(h.tpl_tier)}</span>
      </PageHeading>

      {/* Single-Row Facility Selector Bar (horizontal scroll on 390px mobile, wrap on sm+) */}
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
        <nav
          aria-label="Corridor trauma facilities"
          className="flex flex-nowrap items-center gap-2 overflow-x-auto overscroll-x-contain pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
        >
          {PRIMARY_HFR_PILLS.map((q) => {
            const active = h.hfr_id === q.hfr_id;
            const count = inboundCounts.get(q.hfr_id) ?? 0;
            return (
              <button
                key={q.hfr_id}
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => selectFacility(q.hfr_id)}
                className={`press min-h-[44px] shrink-0 cursor-pointer rounded-pill px-4 text-xs font-medium sm:h-9 sm:min-h-0 ${
                  active ? "bg-sky text-on-sky" : "bg-chip text-ink hover:bg-surface-subtle"
                }`}
              >
                {q.short}
                {count > 0 ? <span className="font-mono tabular"> · {count}</span> : null}
              </button>
            );
          })}

          {overflowHospitals.length > 0 ? (
            <div className="relative inline-flex shrink-0 items-center">
              <label htmlFor="er-overflow-select" className="sr-only">
                More corridor trauma facilities
              </label>
              <select
                id="er-overflow-select"
                value={isOverflowSelected ? h.hfr_id : ""}
                onChange={(e) => selectFacility(e.target.value)}
                className={`min-h-[44px] max-w-[230px] cursor-pointer appearance-none truncate rounded-pill pr-8 pl-3.5 text-[16px] font-medium transition-colors duration-150 sm:h-9 sm:min-h-0 sm:text-xs ${
                  isOverflowSelected
                    ? "bg-sky text-on-sky"
                    : "bg-chip text-ink hover:bg-surface-subtle"
                }`}
              >
                <option value="" disabled>
                  More bays ({overflowHospitals.length})…
                </option>
                {overflowHospitals.map((x) => {
                  const c = inboundCounts.get(x.hfr_id) ?? 0;
                  return (
                    <option key={x.hfr_id} value={x.hfr_id}>
                      {c > 0 ? `${x.name} (${c} inbound)` : x.name}
                    </option>
                  );
                })}
              </select>
              <ChevronDown
                size={16}
                strokeWidth={1.5}
                aria-hidden="true"
                className={`pointer-events-none absolute right-2.5 ${
                  isOverflowSelected ? "text-on-sky" : "text-ink-icon"
                }`}
              />
            </div>
          ) : null}
        </nav>

        <span className="font-mono tabular text-xs text-ink-muted">
          HFR {h.hfr_id} (demo surrogate HFR) · {h.district}
        </span>
      </div>

      {/* Unified 6-Column Architectural Hairline TPL Ledger */}
      <motion.section
        key={h.hfr_id}
        aria-label="Current trauma bay capability"
        initial={reduceMotion ? false : { opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", bounce: 0, duration: 0.35 }}
        className="overflow-clip rounded-card border border-border-subtle bg-surface"
      >
        <dl className="grid grid-cols-2 divide-y divide-border-subtle sm:grid-cols-3 sm:divide-y-0 xl:grid-cols-6 xl:divide-x">
          <div className="px-4 py-3.5 sm:border-r sm:border-b sm:border-border-subtle xl:border-b-0">
            <dt className="flex items-center gap-2 text-xs text-ink-2">
              <ScanLine {...ICON} className="text-ink-icon" />
              CT scanner
            </dt>
            <dd className={`mt-1.5 text-sm font-semibold ${isChc ? "text-ink-muted" : h.ct_functional ? "text-p3" : "text-p1"}`}>
              {isChc ? "No CT (8m airway bay)" : h.ct_functional ? "Functional" : "Down"}
            </dd>
          </div>

          <div className="px-4 py-3.5 sm:border-r sm:border-b sm:border-border-subtle xl:border-b-0">
            <dt className="flex items-center gap-2 text-xs text-ink-2">
              <Brain {...ICON} className="text-ink-icon" />
              Neurosurgery
            </dt>
            <dd className={`mt-1.5 text-sm font-semibold ${h.neurosurgeon_on_call ? "text-ink" : "text-ink-muted"}`}>
              {h.neurosurgeon_on_call ? "On call" : "Off shift"}
            </dd>
          </div>

          <div className="px-4 py-3.5 sm:border-b sm:border-border-subtle xl:border-b-0">
            <dt className="flex items-center gap-2 text-xs text-ink-2">
              <Activity {...ICON} className="text-ink-icon" />
              Orthopaedics
            </dt>
            <dd className={`mt-1.5 text-sm font-semibold ${h.ortho_on_call ? "text-ink" : "text-ink-muted"}`}>
              {h.ortho_on_call ? "On call" : "Off shift"}
            </dd>
          </div>

          <div className="px-4 py-3.5 sm:border-r sm:border-border-subtle">
            <dt className="flex items-center gap-2 text-xs text-ink-2">
              <HeartPulse {...ICON} className="text-ink-icon" />
              Trauma OT
            </dt>
            <dd className={`mt-1.5 text-sm font-semibold ${isChc ? "text-ink-muted" : h.ot_available ? "text-ink" : "text-p2"}`}>
              {isChc ? "480s door cap" : h.ot_available ? "Available" : "Occupied"}
            </dd>
          </div>

          <div className="px-4 py-3.5 sm:border-r sm:border-border-subtle">
            <dt className="flex items-center gap-2 text-xs text-ink-2">
              <BedDouble {...ICON} className="text-ink-icon" />
              ICU ventilators
            </dt>
            <dd className="mt-1.5 font-mono tabular text-sm font-semibold text-ink">
              {blood.ventsAfterLocks ?? h.icu_ventilators_free} free
            </dd>
          </div>

          <div className="px-4 py-3.5">
            <dt className="flex items-center justify-between gap-2 text-xs text-ink-2">
              <span className="inline-flex items-center gap-2">
                <Droplets {...ICON} className="text-ink-icon" />
                O-neg &amp; FFP
              </span>
              <button
                type="button"
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent("chakadola:open-uhi-blood", { detail: { preset: "o_neg" } }),
                  );
                }}
                className="press inline-flex min-h-[44px] cursor-pointer items-center px-1 font-medium text-link hover:text-ink-black hover:underline sm:min-h-0 sm:px-0"
              >
                UHI search
              </button>
            </dt>
            <dd className="mt-1.5 font-mono tabular text-sm font-semibold text-ink">
              {blood.oNegAfterLocks ?? blood.oNeg} u · FFP {blood.ffp}u
            </dd>
          </div>
        </dl>
      </motion.section>

      {/* API-09 ABDM UHI nic2008:86906 e-RaktKosh Live Regional Blood Discovery */}
      <BloodUhiDrawer
        defaultLat={h.lat}
        defaultLon={h.lon}
        selectedHfr={h.hfr_id}
        defaultOpen={autoOpenBlood}
      />

      {/* Balanced 12-Col Workstation: 7 Cols Incoming Pre-Alerts + 5 Cols Shift TPL Matrix */}
      <div className="grid items-start gap-6 xl:grid-cols-12">
        <div className="min-w-0 xl:col-span-7">
          <IncomingPanel
            hfr={h.hfr_id}
            hospital={h}
            incidentsData={incidentsApi.data}
            onReloadIncidents={incidentsApi.reload}
          />
        </div>
        <div className="min-w-0 xl:col-span-5">
          <HeartbeatPanel hospital={h} />
        </div>
      </div>
    </div>
  );
}
