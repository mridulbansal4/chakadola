"use client";
import { Check, Search, X, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { capabilityOf, type Capability } from "@/lib/hospitals";
import type { HospitalState } from "@/lib/seed";
import type { BloodUnits } from "./use-mesh-data";

const STATUS_STYLE: Record<Capability, { dot: string; text: string; label: string }> = {
  ready: { dot: "bg-p3", text: "text-p3", label: "Ready" },
  degraded: { dot: "bg-p2", text: "text-p2", label: "Partial" },
  down: { dot: "bg-p1", text: "text-p1", label: "Bypass" },
};

type HospitalFilter = "all" | "level1" | "ct_neuro" | "pm_rahat";

function formatTierLabel(tier: string): string {
  switch (tier) {
    case "LEVEL_1":
      return "Level 1";
    case "LEVEL_2":
      return "Level 2";
    case "LEVEL_3":
      return "Level 3";
    case "LEVEL_4_CHC":
      return "CHC bay";
    default:
      return tier.replace(/_/g, " ").toLowerCase();
  }
}

/** Accessible searchable & filterable CoERS TPL + e-RaktKosh hospital capability matrix. */
export function HospitalList({
  hospitals,
  bloodByFacility = {},
  optimalHfrId = null,
  pitstopHfrId = null,
}: {
  hospitals: HospitalState[];
  bloodByFacility?: Record<string, BloodUnits>;
  optimalHfrId?: string | null;
  pitstopHfrId?: string | null;
}) {
  const [filter, setFilter] = useState<HospitalFilter>("all");
  const [query, setQuery] = useState("");

  const counts = useMemo(
    () => ({
      all: hospitals.length,
      level1: hospitals.filter((h) => h.tpl_tier === "LEVEL_1").length,
      ct_neuro: hospitals.filter((h) => h.ct_functional && h.neurosurgeon_on_call).length,
      pm_rahat: hospitals.filter((h) => h.pm_rahat_empanelled !== false).length,
    }),
    [hospitals],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hospitals.filter((h) => {
      if (filter === "level1" && h.tpl_tier !== "LEVEL_1") return false;
      if (filter === "ct_neuro" && !(h.ct_functional && h.neurosurgeon_on_call)) return false;
      if (filter === "pm_rahat" && h.pm_rahat_empanelled === false) return false;
      if (!q) return true;
      return (
        h.name.toLowerCase().includes(q) ||
        h.district.toLowerCase().includes(q) ||
        h.hfr_id.toLowerCase().includes(q) ||
        h.tpl_tier.toLowerCase().includes(q)
      );
    });
  }, [hospitals, filter, query]);

  const filterChips: ReadonlyArray<{ id: HospitalFilter; label: string; count: number }> = [
    { id: "all", label: "All", count: counts.all },
    { id: "level1", label: "Level 1 TPL", count: counts.level1 },
    { id: "ct_neuro", label: "CT + Neuro", count: counts.ct_neuro },
    { id: "pm_rahat", label: "PM-RAHAT", count: counts.pm_rahat },
  ];

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="hosp-title" className="text-[17px] font-[540] tracking-[-0.01em] text-ink">
            CoERS TPL &amp; e-RaktKosh capability
          </h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            <span className="font-mono tabular text-ink-2">{filtered.length}</span> of{" "}
            <span className="font-mono tabular">{hospitals.length}</span> ABDM HFR trauma bays on NH-16
          </p>
        </div>

        <div className="relative w-full sm:w-60">
          <Search
            size={16}
            strokeWidth={1.5}
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-icon"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search hospital or HFR"
            aria-label="Search NH-16 hospitals by name, district, or HFR ID"
            className="min-h-[44px] w-full rounded-pill border border-hairline bg-surface-subtle pl-9 pr-10 text-[16px] text-ink placeholder:text-ink-muted outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-9 sm:pr-8 sm:text-sm"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear hospital search"
              className="absolute right-0.5 top-1/2 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 cursor-pointer items-center justify-center rounded-pill text-ink-icon transition-colors duration-150 hover:bg-chip hover:text-ink-black outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:right-1 sm:min-h-0 sm:min-w-0 sm:size-8"
            >
              <X size={16} strokeWidth={1.5} aria-hidden="true" />
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter hospitals by trauma capability">
        {filterChips.map((chip) => {
          const active = filter === chip.id;
          return (
            <button
              key={chip.id}
              type="button"
              aria-pressed={active}
              onClick={() => setFilter(chip.id)}
              className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-pill px-3 text-xs font-medium outline-none transition-[transform,background-color,color] duration-150 active:scale-[0.98] motion-reduce:transition-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:min-h-0 sm:h-8 ${
                active
                  ? "bg-action text-on-action"
                  : "bg-chip text-ink-2 hover:bg-surface-subtle hover:text-ink-black"
              }`}
            >
              <span>{chip.label}</span>
              <span className="font-mono tabular opacity-75">{chip.count}</span>
            </button>
          );
        })}
      </div>

      {/* Mobile (<640px) zero-horizontal-scroll stacked hairline rows */}
      {filtered.length === 0 ? (
        <p className="border-t border-border-subtle py-8 text-center text-sm text-ink-muted sm:hidden">
          No NH-16 facilities match the current filter
        </p>
      ) : (
        <ul
          tabIndex={0}
          aria-labelledby="hosp-title"
          className="max-h-[420px] divide-y divide-border-subtle overflow-y-auto overscroll-contain border-t border-border-subtle outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring-focus)] sm:hidden"
        >
          {filtered.map((h) => {
            const cap = capabilityOf(h);
            const status = STATUS_STYLE[cap];
            const oNeg = bloodByFacility[h.hfr_id]?.o_neg_prbc_units ?? 0;
            const isChc = h.tpl_tier === "LEVEL_4_CHC";
            const isOptimal = optimalHfrId === h.hfr_id;
            const isPitstop = pitstopHfrId === h.hfr_id;

            return (
              <li
                key={`mob-${h.hfr_id}`}
                className={`py-3 transition-colors duration-150 ${
                  isOptimal || isPitstop ? "bg-surface-subtle px-2" : ""
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{h.name}</p>
                    <p className="mt-0.5 truncate font-mono tabular text-xs text-ink-muted">
                      {formatTierLabel(h.tpl_tier)} · {h.district} · {h.hfr_id}
                    </p>
                  </div>
                  <span className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${status.text}`}>
                    <span aria-hidden="true" className={`inline-block size-1.5 rounded-full ${status.dot}`} />
                    <span>{status.label}</span>
                  </span>
                </div>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular text-xs text-ink-2">
                  {isChc ? (
                    <span>8m airway bay</span>
                  ) : (
                    <>
                      <span className={h.ct_functional ? "text-p3" : "text-p1"}>
                        CT {h.ct_functional ? "up" : "down"}
                      </span>
                      <span className={h.neurosurgeon_on_call ? "text-p3" : "text-ink-muted"}>
                        Neuro {h.neurosurgeon_on_call ? "yes" : "no"}
                      </span>
                      <span>{h.icu_ventilators_free} vents</span>
                    </>
                  )}
                  <span className={oNeg >= 2 ? "font-medium text-ink" : "text-ink-muted"}>
                    O-neg {oNeg}
                  </span>
                  {isOptimal ? <span className="font-medium text-p3">Optimal target</span> : null}
                  {isPitstop ? <span className="font-medium text-p2">Pit-stop</span> : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Tablet & desktop (>=640px) structured capability matrix */}
      <div
        className="hidden max-h-[460px] w-full min-w-0 overflow-x-auto overflow-y-auto overscroll-contain sm:block"
        tabIndex={0}
        role="region"
        aria-labelledby="hosp-title"
      >
        <table className="w-full min-w-[620px] table-fixed border-collapse text-left text-sm">
          <thead className="sticky top-0 z-10 bg-surface text-xs text-ink-muted">
            <tr className="border-b border-border-subtle">
              <th scope="col" className="w-[40%] py-3 pr-3 font-medium">Hospital</th>
              <th scope="col" className="w-[12%] py-3 pr-2 font-medium">Tier</th>
              <th scope="col" className="w-[10%] py-3 pr-2 font-medium">CT</th>
              <th scope="col" className="w-[11%] py-3 pr-2 font-medium">Neuro</th>
              <th scope="col" className="w-[8%] py-3 pr-2 text-right font-medium">Vents</th>
              <th scope="col" className="w-[9%] py-3 pr-3 text-right font-medium">O-neg</th>
              <th scope="col" className="w-[10%] py-3 text-right font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-sm text-ink-muted">
                  No NH-16 facilities match the current filter
                </td>
              </tr>
            ) : (
              filtered.map((h) => {
                const cap = capabilityOf(h);
                const status = STATUS_STYLE[cap];
                const oNeg = bloodByFacility[h.hfr_id]?.o_neg_prbc_units ?? 0;
                const isChc = h.tpl_tier === "LEVEL_4_CHC";
                const isOptimal = optimalHfrId === h.hfr_id;
                const isPitstop = pitstopHfrId === h.hfr_id;

                return (
                  <tr
                    key={h.hfr_id}
                    className={`transition-colors duration-150 ${
                      isOptimal || isPitstop ? "bg-surface-subtle" : "hover:bg-surface-subtle"
                    }`}
                  >
                    <th scope="row" className="py-3 pr-3 font-medium text-ink">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate">{h.name}</span>
                        {isOptimal ? (
                          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium text-p3">
                            <span aria-hidden="true" className="inline-block size-1.5 rounded-full bg-p3" />
                            Optimal
                          </span>
                        ) : null}
                        {isPitstop ? (
                          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] font-medium text-p2">
                            <span aria-hidden="true" className="inline-block size-1.5 rounded-full bg-p2" />
                            Pit-stop
                          </span>
                        ) : null}
                      </div>
                      <span className="mt-0.5 block truncate font-mono tabular text-xs font-normal text-ink-muted">
                        {h.district} · {h.hfr_id}
                      </span>
                    </th>

                    <td className="py-3 pr-2 font-mono text-xs whitespace-nowrap text-ink-muted">
                      {formatTierLabel(h.tpl_tier)}
                    </td>

                    <td className="py-3 pr-2 whitespace-nowrap">
                      {isChc ? (
                        <span className="text-xs text-ink-muted">Airway</span>
                      ) : h.ct_functional ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-p3">
                          <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                          Up
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-p1">
                          <XCircle size={16} strokeWidth={1.5} aria-hidden="true" />
                          Down
                        </span>
                      )}
                    </td>

                    <td className="py-3 pr-2 whitespace-nowrap">
                      {isChc ? (
                        <span className="text-xs text-ink-muted">8m bay</span>
                      ) : h.neurosurgeon_on_call ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-p3">
                          <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                          Yes
                        </span>
                      ) : (
                        <span className="text-xs text-ink-muted">No</span>
                      )}
                    </td>

                    <td className="py-3 pr-2 text-right font-mono tabular text-xs whitespace-nowrap text-ink">
                      {isChc ? "—" : h.icu_ventilators_free}
                    </td>

                    <td
                      className={`py-3 pr-3 text-right font-mono tabular text-xs whitespace-nowrap ${
                        oNeg >= 2 ? "font-medium text-ink" : "text-ink-muted"
                      }`}
                    >
                      {oNeg}
                    </td>

                    <td className="py-3 text-right whitespace-nowrap">
                      <span className={`inline-flex items-center justify-end gap-1.5 text-xs font-medium ${status.text}`}>
                        <span aria-hidden="true" className={`inline-block size-1.5 rounded-full ${status.dot}`} />
                        <span>{status.label}</span>
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
