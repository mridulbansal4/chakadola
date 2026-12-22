/**
 * Labelled bootstrap: static hospital list + NH-16 polyline from data/seed/odisha_nh16.json.
 * Used only to draw the corridor before / without the gateway. hfr_ids are demo surrogates and
 * capabilities are synthetic - the UI always labels this as "seed bootstrap".
 */
import seed from "@seed/odisha_nh16.json";

export type HospitalKind = "APEX" | "GOVT" | "PRIVATE" | "CHC";

export interface HospitalState {
  hfr_id: string;
  name: string;
  district: string;
  lat: number;
  lon: number;
  tpl_tier: string;
  ct_functional: boolean;
  neurosurgeon_on_call: boolean;
  ortho_on_call: boolean;
  icu_ventilators_free: number;
  ot_available: boolean;
  pm_rahat_empanelled?: boolean;
  kind?: string;
  airway_bay_ready?: boolean;
  last_heartbeat_at?: string;
  /** "live" once the gateway or an SSE event has confirmed this row. */
  source: "seed" | "live";
}

export interface DemoClip {
  clip_id: string;
  title: string;
  chainage_nh: string;
  lat: number;
  lon: number;
  condition: string;
  scenario: string;
  is_crash: boolean;
}

export interface LatLon {
  lat: number;
  lon: number;
}

export const SEED_DISCLAIMER: string = seed.meta.disclaimer;
export const SEED_CORRIDOR: string = seed.meta.corridor;

export const NH16_POLYLINE: LatLon[] = seed.nh16_polyline.map((p) => ({ lat: p.lat, lon: p.lon }));

export const SEED_HOSPITALS: HospitalState[] = seed.hospitals.map((h) => ({
  ...h,
  source: "seed" as const,
}));

export const DEMO_CLIPS: DemoClip[] = seed.demo_clips.map((c) => ({ ...c }));

export function findClip(id: string): DemoClip | undefined {
  return DEMO_CLIPS.find((c) => c.clip_id.toUpperCase() === id.toUpperCase());
}
