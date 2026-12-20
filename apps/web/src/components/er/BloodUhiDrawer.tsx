"use client";

import seed from "@seed/odisha_nh16.json";
import {
  ChevronDown,
  Clock,
  Droplets,
  MapPin,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { BloodStockSnapshot } from "@chakadola/shared-schemas";
import { Badge } from "@/components/ui/Badge";
import { ApiError, apiRequest, describeError } from "@/lib/api";
import { shortHash } from "@/lib/format";

export interface BloodUhiDrawerProps {
  defaultLat?: number;
  defaultLon?: number;
  selectedHfr?: string;
  defaultOpen?: boolean;
}

export type UhiBloodPreset = "o_neg" | "a_pos" | "b_pos" | "ffp";

export interface UhiBloodFacilityRow extends BloodStockSnapshot {
  name: string;
  district: string | null;
  distance_km: number | null;
  matched_units: Record<string, number>;
}

export interface UhiBloodSearchResult {
  beckn_domain: string;
  beckn_transaction_id: string;
  bpp_id: string;
  timestamp_utc: string | null;
  catalog_ed25519_sig: string | null;
  facilities: UhiBloodFacilityRow[];
  latency_ms: number;
  source: "live" | "seed_fallback";
}

type TrackedBloodGroup = "O_NEG" | "A_POS" | "B_POS";
type BloodComponent = "PRBC" | "FFP";
type RadiusOption = 25 | 45 | 80;
type MinUnitsOption = 1 | 2 | 4;
type Obj = Record<string, unknown>;

interface PresetConfig {
  id: UhiBloodPreset;
  label: string;
  summaryLabel: string;
  bloodGroups: readonly TrackedBloodGroup[];
  component: BloodComponent;
}

const ICON = { size: 16, strokeWidth: 1.5, "aria-hidden": true } as const;

const NH16_DEFAULT_ORIGIN = {
  lat: 20.2588,
  lon: 85.7782,
  label: "NH-16 Bhubaneswar corridor",
} as const;

const PRESETS: readonly PresetConfig[] = [
  {
    id: "o_neg",
    label: "O-Neg PRBC",
    summaryLabel: "O-Neg PRBC",
    bloodGroups: ["O_NEG"],
    component: "PRBC",
  },
  {
    id: "a_pos",
    label: "A+ PRBC",
    summaryLabel: "A+ PRBC",
    bloodGroups: ["A_POS"],
    component: "PRBC",
  },
  {
    id: "b_pos",
    label: "B+ PRBC",
    summaryLabel: "B+ PRBC",
    bloodGroups: ["B_POS"],
    component: "PRBC",
  },
  {
    id: "ffp",
    label: "FFP units",
    summaryLabel: "FFP",
    bloodGroups: ["O_NEG", "A_POS", "B_POS"],
    component: "FFP",
  },
] as const;

const RADIUS_OPTIONS: readonly RadiusOption[] = [25, 45, 80];
const MIN_UNITS_OPTIONS: readonly MinUnitsOption[] = [1, 2, 4];

const SEED_HOSPITAL_MAP = new Map(seed.hospitals.map((h) => [h.hfr_id, h]));
const SEED_BLOOD_MAP = new Map(seed.blood_stock.map((b) => [b.facility_id, b]));

const isFiniteNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const asStr = (v: unknown): string | null =>
  typeof v === "string" && v.trim().length > 0 ? v.trim() : null;
const asObj = (v: unknown): Obj | null =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : null;

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const km = 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
  return Math.round(km * 100) / 100;
}

const IST_CLOCK_FMT = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function formatIstStamp(iso: string | null | undefined): string {
  if (!iso) return "—";
  const ms = Date.parse(iso);
  if (!Number.isNaN(ms)) {
    try {
      return `${IST_CLOCK_FMT.format(new Date(ms))} IST`;
    } catch {
      const ist = new Date(ms + 5.5 * 3_600_000);
      const pad = (n: number) => String(n).padStart(2, "0");
      return `${pad(ist.getUTCHours())}:${pad(ist.getUTCMinutes())}:${pad(ist.getUTCSeconds())} IST`;
    }
  }
  const match = /T(\d{2}:\d{2}:\d{2})/.exec(iso);
  if (match?.[1]) return `${match[1]} IST`;
  return iso.slice(0, 19);
}

function compactFacilityLabel(name: string): string {
  const commaIdx = name.indexOf(",");
  return commaIdx > 0 ? name.slice(0, commaIdx) : name;
}

function normalizeLiveSearchResponse(
  raw: unknown,
  originLat: number,
  originLon: number,
  latencyMs: number,
): UhiBloodSearchResult {
  const obj = asObj(raw) ?? {};
  const ctx = asObj(obj.beckn_context);
  const rawList = Array.isArray(obj.facilities) ? obj.facilities : [];

  const facilities: UhiBloodFacilityRow[] = rawList
    .map((entry): UhiBloodFacilityRow | null => {
      const row = asObj(entry);
      if (!row) return null;
      const facilityId = asStr(row.facility_id);
      if (!facilityId) return null;
      const seedHospital = SEED_HOSPITAL_MAP.get(facilityId);
      const rowLat = isFiniteNum(row.lat) ? row.lat : seedHospital?.lat;
      const rowLon = isFiniteNum(row.lon) ? row.lon : seedHospital?.lon;
      const distanceKm = isFiniteNum(row.distance_km)
        ? row.distance_km
        : isFiniteNum(rowLat) && isFiniteNum(rowLon)
          ? haversineKm(originLat, originLon, rowLat, rowLon)
          : null;

      const matchedObj = asObj(row.matched_units);
      const matchedUnits: Record<string, number> = {};
      if (matchedObj) {
        for (const [k, v] of Object.entries(matchedObj)) {
          if (isFiniteNum(v)) matchedUnits[k] = v;
        }
      }

      return {
        facility_id: facilityId,
        name: asStr(row.name) ?? seedHospital?.name ?? facilityId,
        district: seedHospital?.district ?? null,
        o_neg_prbc_units: isFiniteNum(row.o_neg_prbc_units) ? Math.max(0, Math.trunc(row.o_neg_prbc_units)) : 0,
        a_pos_prbc: isFiniteNum(row.a_pos_prbc) ? Math.max(0, Math.trunc(row.a_pos_prbc)) : 0,
        b_pos_prbc: isFiniteNum(row.b_pos_prbc) ? Math.max(0, Math.trunc(row.b_pos_prbc)) : 0,
        ffp_units: isFiniteNum(row.ffp_units) ? Math.max(0, Math.trunc(row.ffp_units)) : 0,
        synced_at: asStr(row.synced_at) ?? new Date().toISOString(),
        distance_km: distanceKm,
        matched_units: matchedUnits,
      };
    })
    .filter((x): x is UhiBloodFacilityRow => x !== null)
    .sort((a, b) => (a.distance_km ?? Number.POSITIVE_INFINITY) - (b.distance_km ?? Number.POSITIVE_INFINITY));

  return {
    beckn_domain: asStr(obj.beckn_domain) ?? "nic2008:86906",
    beckn_transaction_id: asStr(obj.beckn_transaction_id) ?? "pending-tx",
    bpp_id: asStr(ctx?.bpp_id) ?? "chakadola-sandbox-eraktkosh",
    timestamp_utc: asStr(ctx?.timestamp),
    catalog_ed25519_sig: asStr(obj.catalog_ed25519_sig),
    facilities,
    latency_ms: latencyMs,
    source: "live",
  };
}

function buildOfflineSeedFallback(
  originLat: number,
  originLon: number,
  radiusKm: number,
  preset: PresetConfig,
  minUnits: number,
  latencyMs: number,
): UhiBloodSearchResult {
  const nowIso = new Date().toISOString();
  const facilities: UhiBloodFacilityRow[] = [];

  for (const h of seed.hospitals) {
    const stock = SEED_BLOOD_MAP.get(h.hfr_id);
    if (!stock) continue;
    const distanceKm = haversineKm(originLat, originLon, h.lat, h.lon);
    if (distanceKm > radiusKm) continue;

    const unitsFor = (group: TrackedBloodGroup): number => {
      if (preset.component === "FFP") return stock.ffp_units;
      if (group === "O_NEG") return stock.o_neg_prbc_units;
      if (group === "A_POS") return stock.a_pos_prbc;
      return stock.b_pos_prbc;
    };

    const matched: Record<string, number> = {};
    for (const g of preset.bloodGroups) {
      const count = unitsFor(g);
      if (count >= minUnits) matched[g] = count;
    }
    if (Object.keys(matched).length === 0) continue;

    facilities.push({
      facility_id: h.hfr_id,
      name: h.name,
      district: h.district,
      o_neg_prbc_units: stock.o_neg_prbc_units,
      a_pos_prbc: stock.a_pos_prbc,
      b_pos_prbc: stock.b_pos_prbc,
      ffp_units: stock.ffp_units,
      synced_at: nowIso,
      distance_km: distanceKm,
      matched_units: matched,
    });
  }

  facilities.sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0));

  return {
    beckn_domain: "nic2008:86906",
    beckn_transaction_id: `seed-offline-${preset.id}-${radiusKm}km`,
    bpp_id: "nh16-seed-snapshot",
    timestamp_utc: nowIso,
    catalog_ed25519_sig: null,
    facilities,
    latency_ms: latencyMs,
    source: "seed_fallback",
  };
}

export function BloodUhiDrawer({
  defaultLat,
  defaultLon,
  selectedHfr,
  defaultOpen = false,
}: BloodUhiDrawerProps) {
  const headingId = useId();
  const [open, setOpen] = useState(defaultOpen);
  const [activePresetId, setActivePresetId] = useState<UhiBloodPreset>("o_neg");
  const [radiusKm, setRadiusKm] = useState<RadiusOption>(45);
  const [minUnits, setMinUnits] = useState<MinUnitsOption>(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UhiBloodSearchResult | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const inFlightKeyRef = useRef<string | null>(null);

  const origin = useMemo(() => {
    const selectedFacility = selectedHfr ? SEED_HOSPITAL_MAP.get(selectedHfr) : undefined;
    const lat = isFiniteNum(defaultLat)
      ? defaultLat
      : (selectedFacility?.lat ?? NH16_DEFAULT_ORIGIN.lat);
    const lon = isFiniteNum(defaultLon)
      ? defaultLon
      : (selectedFacility?.lon ?? NH16_DEFAULT_ORIGIN.lon);
    const label = selectedFacility
      ? compactFacilityLabel(selectedFacility.name)
      : selectedHfr
        ? `HFR ${selectedHfr}`
        : NH16_DEFAULT_ORIGIN.label;
    return { lat, lon, label };
  }, [defaultLat, defaultLon, selectedHfr]);

  const activePreset = useMemo(
    () => PRESETS.find((p) => p.id === activePresetId) ?? PRESETS[0]!,
    [activePresetId],
  );

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const executeSearch = useCallback(
    async (
      presetId: UhiBloodPreset,
      nextRadiusKm: RadiusOption,
      nextMinUnits: MinUnitsOption,
      force = false,
    ) => {
      const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0]!;
      const queryKey = `${preset.id}|${origin.lat.toFixed(5)}|${origin.lon.toFixed(5)}|${nextRadiusKm}|${nextMinUnits}`;
      if (!force && inFlightKeyRef.current === queryKey) return;

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      inFlightKeyRef.current = queryKey;

      setBusy(true);
      setError(null);
      const t0 = typeof performance !== "undefined" ? performance.now() : Date.now();

      try {
        const payload = {
          lat: origin.lat,
          lon: origin.lon,
          radius_km: nextRadiusKm,
          blood_groups: [...preset.bloodGroups],
          component: preset.component,
          min_units: nextMinUnits,
        };
        const raw = await apiRequest<unknown>("/api/v1/uhi/blood-stock/search", {
          method: "POST",
          body: payload,
          signal: ctrl.signal,
          timeoutMs: 4000,
        });
        if (ctrl.signal.aborted) return;
        const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
        setResult(normalizeLiveSearchResponse(raw, origin.lat, origin.lon, Math.max(0.1, elapsed)));
      } catch (err) {
        if (ctrl.signal.aborted) return;
        const elapsed = (typeof performance !== "undefined" ? performance.now() : Date.now()) - t0;
        if (err instanceof ApiError && err.unreachable) {
          setResult(
            buildOfflineSeedFallback(
              origin.lat,
              origin.lon,
              nextRadiusKm,
              preset,
              nextMinUnits,
              Math.max(0.1, elapsed),
            ),
          );
        } else {
          setError(describeError(err));
        }
      } finally {
        if (abortRef.current === ctrl) {
          inFlightKeyRef.current = null;
          setBusy(false);
        }
      }
    },
    [origin.lat, origin.lon],
  );

  useEffect(() => {
    const onExternalOpen = (ev: Event) => {
      const detail = asObj((ev as CustomEvent).detail);
      const requested = asStr(detail?.preset);
      const validPreset: UhiBloodPreset =
        requested === "a_pos" || requested === "b_pos" || requested === "ffp" || requested === "o_neg"
          ? requested
          : activePresetId;
      setActivePresetId(validPreset);
      setOpen(true);
      void executeSearch(validPreset, radiusKm, minUnits, true);
    };
    window.addEventListener("chakadola:open-uhi-blood", onExternalOpen);
    return () => window.removeEventListener("chakadola:open-uhi-blood", onExternalOpen);
  }, [activePresetId, executeSearch, minUnits, radiusKm]);

  useEffect(() => {
    if (!defaultOpen) return;
    setOpen(true);
    void executeSearch(activePresetId, radiusKm, minUnits);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultOpen]);

  // Keep distances and regional blood availability aligned when the CMO switches /er bay while open.
  useEffect(() => {
    if (!open) return;
    void executeSearch(activePresetId, radiusKm, minUnits);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [origin.lat, origin.lon]);

  const handlePresetClick = (presetId: UhiBloodPreset) => {
    setActivePresetId(presetId);
    if (!open) {
      setOpen(true);
    }
    void executeSearch(presetId, radiusKm, minUnits, true);
  };

  const handleToggleOpen = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && result === null && !busy) {
      void executeSearch(activePresetId, radiusKm, minUnits);
    }
  };

  const handleRadiusChange = (nextRadius: RadiusOption) => {
    setRadiusKm(nextRadius);
    void executeSearch(activePresetId, nextRadius, minUnits, true);
  };

  const handleMinUnitsChange = (nextMin: MinUnitsOption) => {
    setMinUnits(nextMin);
    void executeSearch(activePresetId, radiusKm, nextMin, true);
  };

  const totals = useMemo(() => {
    const rows = result?.facilities ?? [];
    let oNeg = 0;
    let aPos = 0;
    let bPos = 0;
    let ffp = 0;
    for (const r of rows) {
      oNeg += r.o_neg_prbc_units;
      aPos += r.a_pos_prbc;
      bPos += r.b_pos_prbc;
      ffp += r.ffp_units;
    }
    return { count: rows.length, oNeg, aPos, bPos, ffp };
  }, [result]);

  return (
    <section
      id="er-uhi-blood-drawer"
      data-testid="er-uhi-blood-drawer"
      aria-labelledby={headingId}
      className="overflow-clip rounded-card border border-border-subtle bg-surface"
    >
      {/* Always-visible 1-Click ABDM UHI Blood Discovery Strip Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <Droplets {...ICON} className="shrink-0 text-ink-icon" />
            <h2
              id={headingId}
              className="text-[15px] leading-5 font-[540] tracking-[-0.01em] text-ink"
            >
              ABDM UHI e-RaktKosh live blood discovery
            </h2>
            <span className="font-mono tabular text-xs text-ink-muted">
              nic2008:86906
            </span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-ink-2">
            <span className="inline-flex items-center gap-1.5">
              <MapPin {...ICON} className="text-ink-icon" />
              <span>{origin.label}</span>
            </span>
            <span className="font-mono tabular text-ink-muted">
              {radiusKm} km radius, min {minUnits} u
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="1-click NH-16 blood stock queries"
            className="flex flex-wrap items-center gap-1.5"
          >
            {PRESETS.map((preset) => {
              const selected = open && activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handlePresetClick(preset.id)}
                  className={`press min-h-[44px] cursor-pointer rounded-pill border px-3.5 text-xs font-medium whitespace-nowrap sm:h-9 sm:min-h-0 ${
                    selected
                      ? "border-transparent bg-sky text-on-sky"
                      : "border-transparent bg-chip text-ink hover:bg-surface-subtle hover:text-ink-black"
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            aria-expanded={open}
            onClick={handleToggleOpen}
            className="press inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill border border-hairline bg-surface px-3.5 text-xs font-medium text-ink hover:bg-surface-subtle hover:text-ink-black sm:h-9 sm:min-h-0"
          >
            <span className="font-mono tabular">
              {result ? `${totals.count} banks` : open ? "Collapse" : "Ledger"}
            </span>
            <ChevronDown
              {...ICON}
              className={`text-ink-icon transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            />
          </button>
        </div>
      </div>

      {/* Collapsible CSS Grid 0fr <-> 1fr Discovery Ledger */}
      <div
        data-open={open ? "true" : "false"}
        aria-hidden={!open}
        inert={!open || undefined}
        className={`disclosure-collapse grid ${
          open ? "grid-rows-[1fr]" : "pointer-events-none grid-rows-[0fr]"
        }`}
      >
        <div className="min-h-0 overflow-clip">
          {/* Radius / Min-Unit Controls & Signed Beckn Telemetry Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface-subtle/50 px-5 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-1.5" role="group" aria-label="Search radius">
                <span className="text-ink-2">Radius</span>
                {RADIUS_OPTIONS.map((opt) => {
                  const active = radiusKm === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleRadiusChange(opt)}
                      className={`press min-h-[44px] cursor-pointer rounded-pill px-3 font-mono tabular text-xs font-medium sm:h-8 sm:min-h-0 ${
                        active
                          ? "bg-action text-on-action"
                          : "bg-chip text-ink hover:bg-surface-subtle hover:text-ink-black"
                      }`}
                    >
                      {opt} km
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5" role="group" aria-label="Minimum units threshold">
                <span className="text-ink-2">Min stock</span>
                {MIN_UNITS_OPTIONS.map((opt) => {
                  const active = minUnits === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleMinUnitsChange(opt)}
                      className={`press min-h-[44px] cursor-pointer rounded-pill px-3 font-mono tabular text-xs font-medium sm:h-8 sm:min-h-0 ${
                        active
                          ? "bg-action text-on-action"
                          : "bg-chip text-ink hover:bg-surface-subtle hover:text-ink-black"
                      }`}
                    >
                      {opt}+ u
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                disabled={busy}
                aria-busy={busy || undefined}
                onClick={() => void executeSearch(activePresetId, radiusKm, minUnits, true)}
                className="press inline-grid min-h-[44px] cursor-pointer place-items-center rounded-pill border border-hairline bg-surface px-3.5 text-xs font-medium text-ink hover:bg-surface-subtle hover:text-ink-black disabled:cursor-default disabled:opacity-50 sm:h-8 sm:min-h-0"
              >
                <span
                  className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${busy ? "invisible" : ""}`}
                  aria-hidden={busy ? "true" : undefined}
                >
                  <RefreshCw {...ICON} className="text-ink-icon" />
                  <span>Refresh</span>
                </span>
                <span
                  className={`col-start-1 row-start-1 inline-flex items-center gap-1.5 ${busy ? "" : "invisible"}`}
                  aria-hidden={busy ? undefined : "true"}
                >
                  <RefreshCw {...ICON} className={`text-ink-icon ${busy ? "spin" : ""}`} />
                  <span>Syncing…</span>
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {result ? (
                <>
                  <Badge
                    tone={result.source === "live" ? "sealed" : "urgent"}
                    icon={result.source === "live" ? <ShieldCheck {...ICON} /> : undefined}
                  >
                    {result.source === "live" ? "Beckn on_search signed" : "Seed snapshot (offline)"}
                  </Badge>
                  <span className="font-mono tabular text-ink-muted">
                    tx {shortHash(result.beckn_transaction_id, 8, 4)}
                  </span>
                  {result.catalog_ed25519_sig ? (
                    <span className="font-mono tabular text-ink-muted">
                      Ed25519 {shortHash(result.catalog_ed25519_sig, 8, 6)}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1 font-mono tabular text-ink-2">
                    <Clock {...ICON} className="text-ink-icon" />
                    {result.latency_ms.toFixed(1)} ms
                  </span>
                </>
              ) : (
                <span className="font-mono tabular text-ink-muted">
                  POST /api/v1/uhi/blood-stock/search
                </span>
              )}
            </div>
          </div>

          {error ? (
            <p
              role="alert"
              className="border-t border-border-subtle bg-tint-p1 px-5 py-3 text-xs font-medium text-p1"
            >
              {error}
            </p>
          ) : null}

          {/* 4-Column Corridor Blood Summary Hairlines (Zero Nested Boxes) */}
          <dl className="grid grid-cols-2 divide-y divide-border-subtle border-t border-border-subtle sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-5 py-3">
              <dt className="text-xs text-ink-2">Matching NH-16 banks</dt>
              <dd className="mt-1 font-mono tabular text-sm font-semibold text-ink">
                {result ? `${totals.count} within ${radiusKm} km` : busy ? "Querying…" : "—"}
              </dd>
            </div>
            <div className="px-5 py-3">
              <dt className="text-xs text-ink-2">O-Neg PRBC (net of holds)</dt>
              <dd
                className={`mt-1 font-mono tabular text-sm font-semibold ${
                  activePreset.id === "o_neg" ? (totals.oNeg > 0 ? "text-p3" : "text-p1") : "text-ink"
                }`}
              >
                {result ? `${totals.oNeg} u` : "—"}
              </dd>
            </div>
            <div className="px-5 py-3">
              <dt className="text-xs text-ink-2">A+ and B+ PRBC</dt>
              <dd
                className={`mt-1 font-mono tabular text-sm font-semibold ${
                  activePreset.id === "a_pos" || activePreset.id === "b_pos" ? "text-p3" : "text-ink"
                }`}
              >
                {result ? `${totals.aPos} u / ${totals.bPos} u` : "—"}
              </dd>
            </div>
            <div className="px-5 py-3">
              <dt className="text-xs text-ink-2">Fresh frozen plasma (FFP)</dt>
              <dd
                className={`mt-1 font-mono tabular text-sm font-semibold ${
                  activePreset.id === "ffp" ? (totals.ffp > 0 ? "text-p3" : "text-p1") : "text-ink"
                }`}
              >
                {result ? `${totals.ffp} u` : "—"}
              </dd>
            </div>
          </dl>

          {/* Unboxed Hairline Blood Bank Ledger (390px Stacked Mobile + Desktop Table) */}
          <div className="max-h-80 overflow-y-auto overscroll-contain border-t border-border-subtle">
            {result && result.facilities.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-5 text-xs text-ink-2">
                <span>
                  No NH-16 blood bank within{" "}
                  <strong className="font-mono tabular font-semibold text-ink">{radiusKm} km</strong> reports{" "}
                  <strong className="font-mono tabular font-semibold text-ink">{minUnits}+ u</strong> of{" "}
                  <strong className="font-semibold text-ink">{activePreset.summaryLabel}</strong>
                </span>
                {radiusKm < 80 ? (
                  <button
                    type="button"
                    onClick={() => handleRadiusChange(80)}
                    className="press min-h-[44px] cursor-pointer rounded-pill bg-sky px-3.5 text-xs font-medium text-on-sky sm:h-8 sm:min-h-0"
                  >
                    Expand radius to 80 km
                  </button>
                ) : null}
              </div>
            ) : (
              <>
                <ul
                  aria-label="ABDM UHI e-RaktKosh NH-16 blood bank stock ledger"
                  className="divide-y divide-border-subtle sm:hidden"
                >
                  {(result?.facilities ?? []).map((row) => {
                    const isSelectedBay = Boolean(selectedHfr && row.facility_id === selectedHfr);
                    return (
                      <li
                        key={row.facility_id}
                        className={`px-5 py-3.5 text-xs ${isSelectedBay ? "bg-surface-subtle/60" : ""}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-ink">{row.name}</span>
                              {isSelectedBay ? <Badge tone="sky">Selected bay</Badge> : null}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono tabular text-ink-muted">
                              <span>{row.facility_id}</span>
                              {row.district ? <span>{row.district}</span> : null}
                              <span>{formatIstStamp(row.synced_at)}</span>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono tabular text-ink-2">
                            {row.distance_km !== null ? `${row.distance_km.toFixed(1)} km` : "—"}
                          </span>
                        </div>
                        <dl className="mt-2.5 grid grid-cols-4 gap-2 pt-1">
                          <div>
                            <dt className="text-ink-muted">O-Neg</dt>
                            <dd
                              className={`mt-0.5 font-mono tabular ${
                                activePreset.id === "o_neg" ? "font-semibold text-p3" : "font-medium text-ink"
                              }`}
                            >
                              {row.o_neg_prbc_units} u
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-muted">A+</dt>
                            <dd
                              className={`mt-0.5 font-mono tabular ${
                                activePreset.id === "a_pos" ? "font-semibold text-p3" : "font-medium text-ink"
                              }`}
                            >
                              {row.a_pos_prbc} u
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-muted">B+</dt>
                            <dd
                              className={`mt-0.5 font-mono tabular ${
                                activePreset.id === "b_pos" ? "font-semibold text-p3" : "font-medium text-ink"
                              }`}
                            >
                              {row.b_pos_prbc} u
                            </dd>
                          </div>
                          <div>
                            <dt className="text-ink-muted">FFP</dt>
                            <dd
                              className={`mt-0.5 font-mono tabular ${
                                activePreset.id === "ffp" ? "font-semibold text-p3" : "font-medium text-ink"
                              }`}
                            >
                              {row.ffp_units} u
                            </dd>
                          </div>
                        </dl>
                      </li>
                    );
                  })}
                </ul>

                <table
                  className="hidden w-full border-collapse text-left text-xs sm:table"
                  aria-label="ABDM UHI e-RaktKosh NH-16 blood bank stock ledger"
                >
                  <thead className="sticky top-0 z-10 border-b border-border-subtle bg-surface text-ink-2">
                    <tr>
                      <th scope="col" className="px-5 py-2.5 font-medium">
                        Blood bank facility
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">
                        Distance
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">
                        O-Neg PRBC
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">
                        A+ PRBC
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">
                        B+ PRBC
                      </th>
                      <th scope="col" className="px-3 py-2.5 text-right font-medium">
                        FFP
                      </th>
                      <th scope="col" className="px-5 py-2.5 text-right font-medium">
                        Synced
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {(result?.facilities ?? []).map((row) => {
                      const isSelectedBay = Boolean(selectedHfr && row.facility_id === selectedHfr);
                      return (
                        <tr
                          key={row.facility_id}
                          className={`transition-colors duration-150 hover:bg-surface-subtle ${
                            isSelectedBay ? "bg-surface-subtle/60" : ""
                          }`}
                        >
                          <td className="px-5 py-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-medium text-ink">{row.name}</span>
                              {isSelectedBay ? <Badge tone="sky">Selected bay</Badge> : null}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 font-mono tabular text-ink-muted">
                              <span>{row.facility_id}</span>
                              {row.district ? <span>{row.district}</span> : null}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular text-ink-2">
                            {row.distance_km !== null ? `${row.distance_km.toFixed(1)} km` : "—"}
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono tabular ${
                              activePreset.id === "o_neg"
                                ? "font-semibold text-p3"
                                : row.o_neg_prbc_units === 0
                                  ? "text-ink-muted"
                                  : "font-medium text-ink"
                            }`}
                          >
                            {row.o_neg_prbc_units} u
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono tabular ${
                              activePreset.id === "a_pos" ? "font-semibold text-p3" : "font-medium text-ink"
                            }`}
                          >
                            {row.a_pos_prbc} u
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono tabular ${
                              activePreset.id === "b_pos" ? "font-semibold text-p3" : "font-medium text-ink"
                            }`}
                          >
                            {row.b_pos_prbc} u
                          </td>
                          <td
                            className={`px-3 py-3 text-right font-mono tabular ${
                              activePreset.id === "ffp" ? "font-semibold text-p3" : "font-medium text-ink"
                            }`}
                          >
                            {row.ffp_units} u
                          </td>
                          <td className="px-5 py-3 text-right font-mono tabular text-ink-muted">
                            {formatIstStamp(row.synced_at)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
