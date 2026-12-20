import { describe, expect, it } from "vitest";
import { pwaUrl } from "./config";
import { rahatCountdown } from "./countdown";
import { CONDITIONS, normalizeEval } from "./evals";
import { formatCountdown, formatLatency } from "./format";
import { normalizePolyline } from "./geo";
import { capabilityOf, findHospital } from "./hospitals";
import { activeIncidents, emptyLiveState, parseEnvelope, reduceEvent } from "./live-state";
import { parseCommand } from "./omnibox";
import { normalizeReplay } from "./replay";
import { SEED_HOSPITALS } from "./seed";

describe("omnibox grammar", () => {
  it("parses replay, ct, approve and navigation", () => {
    expect(parseCommand("replay B")).toEqual({ kind: "replay", clip: "B" });
    expect(parseCommand("ct down SCB")).toEqual({ kind: "ct", hospitalQuery: "SCB", functional: false });
    expect(parseCommand("ct up scb")).toMatchObject({ functional: true });
    expect(parseCommand("approve abc-1 EDAR-1")).toEqual({ kind: "approve", caseId: "abc-1", edarVictimId: "EDAR-1" });
    expect(parseCommand("open er")).toMatchObject({ kind: "navigate", href: "/er" });
    expect(parseCommand("vision")).toMatchObject({ kind: "navigate", href: "/vision", label: "Vision & ML lab" });
    expect(parseCommand("open vision")).toMatchObject({ kind: "navigate", href: "/vision" });
    expect(parseCommand("yolo")).toMatchObject({ kind: "navigate", href: "/vision" });
    expect(parseCommand("imu")).toMatchObject({ kind: "navigate", href: "/vision" });
    expect(parseCommand("staging")).toMatchObject({ kind: "navigate", href: "/vision" });
    expect(parseCommand("open bystander")).toMatchObject({ kind: "navigate", href: "/bystander" });
    expect(parseCommand("open bystander mobile")).toMatchObject({ kind: "navigate", href: "/bystander" });
    expect(parseCommand("rakshak")).toMatchObject({ kind: "navigate", href: "/bystander" });
    expect(parseCommand("replay Z").kind).toBe("unknown");
  });
});

describe("pwaUrl", () => {
  it("builds clean bystander PWA URLs and omits falsy params", () => {
    expect(pwaUrl()).toBe("http://localhost:3001/");
    expect(pwaUrl({ embed: false, incident: null, fast: false })).toBe("http://localhost:3001/");
    expect(pwaUrl({ embed: true, incident: "inc-1", fast: true, theme: "night-command", tab: "sos" })).toBe(
      "http://localhost:3001/?embed=1&incident=inc-1&theme=night-command&fast=1&tab=sos",
    );
  });
});

describe("hospitals", () => {
  it("finds SCB from the seed and colours capability", () => {
    const scb = findHospital(SEED_HOSPITALS, "SCB");
    expect(scb?.hfr_id).toBe("IN0410000001");
    expect(capabilityOf({ ...scb!, ct_functional: false })).toBe("down");
    expect(capabilityOf(scb!)).toBe("ready");
    expect(SEED_HOSPITALS).toHaveLength(18);
  });
});

describe("live state reducer", () => {
  it("folds detection + route and dedupes by event_id", () => {
    const ev = parseEnvelope(
      "incident.detected",
      JSON.stringify({ event_id: "e1", type: "incident.detected", incident_id: "i1", ts_ms: 1, payload: { lat: 20.1, lon: 85.6, trigger_source: "ais140" } }),
    )!;
    let s = reduceEvent(emptyLiveState(), ev);
    s = reduceEvent(s, ev);
    expect(s.events).toHaveLength(1);
    expect(activeIncidents(s)[0]?.position).toEqual({ lat: 20.1, lon: 85.6 });
    s = reduceEvent(s, { event_id: "e2", type: "route.decided", incident_id: "i1", ts_ms: 2, payload: { route_polyline: [[85.6, 20.1], [85.8, 20.3]] } });
    expect(s.routes.i1?.polyline).toEqual([{ lat: 20.1, lon: 85.6 }, { lat: 20.3, lon: 85.8 }]);
    s = reduceEvent(s, { event_id: "e3", type: "incident.updated", incident_id: "i1", ts_ms: 3, payload: { status: "CLOSED" } });
    expect(activeIncidents(s)).toHaveLength(0);
  });
  it("accepts bare payload data and geojson polylines", () => {
    expect(parseEnvelope("x", "{\"a\":1}", 5)).toMatchObject({ type: "x", ts_ms: 5, payload: { a: 1 } });
    expect(normalizePolyline({ type: "LineString", coordinates: [[1, 2]] })).toEqual([{ lat: 2, lon: 1 }]);
  });
});

describe("normalisers never invent numbers", () => {
  it("replay missing fields stay null", () => {
    const r = normalizeReplay({ replay_run_id: "r1", legacy_euclidean: {}, chakadola_orchestrated: { survival_prob: 0.8, solve_micros: 900 } });
    expect(r.legacy.survival_prob).toBeNull();
    expect(r.chakadola.survival_prob).toBe(0.8);
    expect(r.solve_micros).toBe(900);
  });
  it("eval table lists all five conditions, unmeasured ones empty", () => {
    const t = normalizeEval({ synthetic: true, conditions: { day: { recall: 0.9 }, night: { recall: 0.7 } } });
    expect(t.rows.slice(0, 5).map((r) => r.label)).toEqual(CONDITIONS.map((c) => c.label));
    expect(t.rows[0]!.metrics.recall).toBe(0.9);
    expect(t.rows[3]!.measured).toBe(false);
    expect(t.synthetic).toBe(true);
  });
});

describe("format + countdown", () => {
  it("formats", () => {
    expect(formatCountdown(3_723_000)).toBe("01:02:03");
    expect(formatLatency(850)).toBe("850 µs");
    expect(formatLatency(2500)).toBe("2.50 ms");
  });
  it("countdown windows", () => {
    const now = Date.parse("2026-01-01T00:00:00Z");
    expect(rahatCountdown("2026-01-01T12:00:00Z", now).fraction).toBeCloseTo(0.5);
    expect(rahatCountdown("2026-01-01T01:00:00Z", now).tone).toBe("critical");
    expect(rahatCountdown("2025-12-31T00:00:00Z", now).tone).toBe("expired");
  });
});

import { emptyLiveState as emptyState, seedIncidents, activeIncidents as active } from "./live-state";

describe("seedIncidents", () => {
  it("adds list-API incidents without feed events, and skips ones already live", () => {
    const s = seedIncidents(emptyState(), [
      { incident_id: "a", status: "AMBULANCE_EN_ROUTE", lat: 20.1, lon: 85.6, detected_at_utc: "2026-12-18T10:00:00Z" },
      { incident_id: "b", status: "CLOSED", lat: 20.2, lon: 85.7 },
    ]);
    expect(Object.keys(s.incidents).sort()).toEqual(["a", "b"]);
    expect(s.events).toHaveLength(0);
    expect(active(s).map((i) => i.incident_id)).toEqual(["a"]);
    expect(seedIncidents(s, [{ incident_id: "a", status: "CLOSED" }]).incidents.a?.status).toBe("AMBULANCE_EN_ROUTE");
  });
});
