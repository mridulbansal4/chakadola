import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { capabilityOf, CAPABILITY_LABEL, type Capability } from "@/lib/hospitals";
import type { HospitalState } from "@/lib/seed";

const TONE: Record<Capability, BadgeTone> = { ready: "ready", degraded: "urgent", down: "critical" };

/** Accessible tabular twin of the hospital map layer. */
export function HospitalList({ hospitals }: { hospitals: HospitalState[] }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Hospital capability table (scrolls horizontally)">
      <h2 id="hosp-title" className="mb-2 text-[18px] font-semibold tracking-[-0.01em]">CoERS TPL capability</h2>
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="text-xs text-ink-muted">
          <tr className="border-b border-hairline">
            <th scope="col" className="py-2 pr-3 font-medium">Hospital</th>
            <th scope="col" className="py-2 pr-3 font-medium">Tier</th>
            <th scope="col" className="py-2 pr-3 font-medium">CT</th>
            <th scope="col" className="py-2 pr-3 font-medium">Neuro</th>
            <th scope="col" className="py-2 pr-3 font-medium">ICU vents</th>
            <th scope="col" className="py-2 pr-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody>
          {hospitals.map((h) => {
            const cap = capabilityOf(h);
            return (
              <tr key={h.hfr_id} className="border-b border-hairline last:border-0">
                <th scope="row" className="py-2 pr-3 font-medium text-ink">
                  {h.name}
                  <span className="block font-mono text-xs font-normal text-ink-muted">{h.hfr_id}{h.source === "seed" ? " · seed" : ""}</span>
                </th>
                <td className="py-2 pr-3 text-ink-2">{h.tpl_tier.replace("LEVEL_", "L").replace("_CHC", " CHC")}</td>
                <td className="py-2 pr-3">{h.ct_functional ? "Up" : "Down"}</td>
                <td className="py-2 pr-3">{h.neurosurgeon_on_call ? "On call" : "No"}</td>
                <td className="py-2 pr-3 font-mono tabular">{h.icu_ventilators_free}</td>
                <td className="py-2 pr-3"><Badge tone={TONE[cap]}>{CAPABILITY_LABEL[cap]}</Badge></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
