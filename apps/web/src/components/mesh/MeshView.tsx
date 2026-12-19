"use client";
import { Layers, Smartphone } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Pill, PillLink } from "@/components/ui/Pill";
import { OfflineState } from "@/components/ui/States";
import { CAPABILITY_LABEL, CAPABILITY_TOKEN, type Capability } from "@/lib/hospitals";
import { SEED_DISCLAIMER } from "@/lib/seed";
import type { MapPoint } from "@/lib/map-features";
import { EventFeed } from "./EventFeed";
import { HospitalList } from "./HospitalList";
import { IncidentCard } from "./IncidentCard";
import { MeshMap, type MeshLayers } from "./MeshMap";
import { useMeshData } from "./use-mesh-data";

const TILES_KEY = "chakadola.map.tiles";

function Legend() {
  const swatch = (token: string) => <span aria-hidden className="inline-block size-2.5 rounded-full" style={{ background: `var(${token})` }} />;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2" aria-label="Map legend">
      {(Object.keys(CAPABILITY_LABEL) as Capability[]).map((k) => (
        <li key={k} className="inline-flex items-center gap-1.5">{swatch(CAPABILITY_TOKEN[k])}{CAPABILITY_LABEL[k]}</li>
      ))}
      <li className="inline-flex items-center gap-1.5">{swatch("--state-p1-critical")}Active incident</li>
      <li className="inline-flex items-center gap-1.5">{swatch("--accent-link")}Ambulance</li>
      <li className="inline-flex items-center gap-1.5">{swatch("--state-rahat-sealed")}Rakshak</li>
      <li className="inline-flex items-center gap-1.5">{swatch("--brand-gold")}ATCS junction lease</li>
      <li className="inline-flex items-center gap-1.5">{swatch("--accent-indigo")}Decided route</li>
    </ul>
  );
}

export function MeshView() {
  const { live, incidents, ambulances, rakshaks, leases, routes, offline } = useMeshData();
  const [tiles, setTiles] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem(TILES_KEY);
    setTiles(stored ? stored === "on" : navigator.onLine);
  }, []);
  const toggleTiles = () => {
    setTiles((t) => {
      window.localStorage.setItem(TILES_KEY, t ? "off" : "on");
      return !t;
    });
  };

  const incidentPoints = useMemo<MapPoint[]>(
    () => incidents.flatMap((i) => (i.position ? [{ id: i.incident_id, ...i.position, label: `Incident ${i.incident_id.slice(0, 8)}`, detail: i.status }] : [])),
    [incidents],
  );
  const layers = useMemo<MeshLayers>(
    () => ({ hospitals: live.hospitals, incidents: incidentPoints, ambulances, rakshaks, leases, routes }),
    [live.hospitals, incidentPoints, ambulances, rakshaks, leases, routes],
  );
  const current = incidents.find((i) => i.incident_id === selected) ?? incidents[0] ?? null;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-[40px] leading-[1.05] tracking-[-0.025em]">Live mesh</h1>
            <p className="text-sm text-ink-2">
              NH-16 Balugaon · Tangi · Khordha · Bhubaneswar · Cuttack —{" "}
              <span className="font-mono tabular">{live.hospitals.length}</span> hospitals,{" "}
              <span className="font-mono tabular">{ambulances.length}</span> ambulances,{" "}
              <span className="font-mono tabular">{incidents.length}</span> active incidents
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PillLink
              href={current ? `/bystander?incident=${encodeURIComponent(current.incident_id)}` : "/bystander"}
              tone="sky"
              icon={<Smartphone size={16} strokeWidth={1.75} aria-hidden />}
            >
              Bystander mobile
            </PillLink>
            <Pill onClick={toggleTiles} aria-pressed={tiles} icon={<Layers size={16} strokeWidth={1.75} aria-hidden />}>
              {tiles ? "Street tiles on" : "Plain corridor view"}
            </Pill>
          </div>
        </div>
        <section aria-label="Corridor map" className="relative h-[min(68dvh,720px)] min-h-[420px] overflow-hidden rounded-card border border-hairline">
          <MeshMap layers={layers} tiles={tiles} onSelectIncident={setSelected} />
        </section>
        <Legend />
        {live.hospitalsSource === "seed" ? (
          <p className="text-xs text-ink-muted">
            Hospital layer: seed bootstrap from data/seed/odisha_nh16.json until the gateway answers. {SEED_DISCLAIMER}
          </p>
        ) : null}
        {offline ? <OfflineState what="Incidents and fleet" /> : null}
        <Card aria-labelledby="hosp-title">
          <HospitalList hospitals={live.hospitals} />
        </Card>
      </div>
      <div className="flex min-w-0 flex-col gap-4 xl:max-h-[calc(100dvh-140px)] xl:sticky xl:top-0">
        {incidents.length > 1 ? (
          <label className="text-sm text-ink-2">
            Incident{" "}
            <select
              value={current?.incident_id ?? ""}
              onChange={(e) => setSelected(e.target.value)}
              className="ml-2 rounded-pill border border-hairline bg-surface px-3 py-1.5 font-mono text-sm"
            >
              {incidents.map((i) => <option key={i.incident_id} value={i.incident_id}>{i.incident_id.slice(0, 8)} · {i.status}</option>)}
            </select>
          </label>
        ) : null}
        <IncidentCard incident={current} route={current ? live.state.routes[current.incident_id] : undefined} />
        <EventFeed />
      </div>
    </div>
  );
}
