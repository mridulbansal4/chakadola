import { describe, expect, it } from "vitest";
import { countTplReady } from "@/lib/hospitals";
import { criticalIncidents, emptyLiveState, parseEnvelope, reduceEvent } from "@/lib/live-state";
import { OMNIBOX_PRESETS, filterPresets, parseCommand } from "@/lib/omnibox";
import { SEED_HOSPITALS } from "@/lib/seed";

describe("omnibox Wave 2 protocol & NL intents", () => {
  it("parses AIS-140, Rakshak R-tree, ATCS/VEERA, Sanjaya GeoJSON, Blood (?blood=1), Rah-Veer, BSA63 & Kavach", () => {
    expect(parseCommand("ais140")).toEqual({ kind: "ais140" });
    expect(parseCommand("inject ais140 frame")).toEqual({ kind: "ais140" });
    expect(parseCommand("epb")).toEqual({ kind: "ais140" });
    expect(parseCommand("dispatch rakshak")).toEqual({ kind: "rakshak_dispatch" });
    expect(parseCommand("rakshak dispatch")).toEqual({ kind: "rakshak_dispatch" });
    expect(parseCommand("rakshak")).toMatchObject({ kind: "navigate", href: "/bystander" });
    expect(parseCommand("preempt")).toEqual({ kind: "preempt", triggerVeera: false });
    expect(parseCommand("preempt traffic signal")).toEqual({ kind: "preempt", triggerVeera: false });
    expect(parseCommand("preempt veera")).toEqual({ kind: "preempt", triggerVeera: true });
    expect(parseCommand("veera")).toEqual({ kind: "preempt", triggerVeera: true });
    expect(parseCommand("sanjaya")).toEqual({ kind: "sanjaya" });
    expect(parseCommand("geojson")).toEqual({ kind: "sanjaya" });
    expect(parseCommand("blood")).toMatchObject({ kind: "navigate", href: "/er?blood=1" });
    expect(parseCommand("search blood")).toMatchObject({ kind: "navigate", href: "/er?blood=1" });
    expect(parseCommand("open blood")).toMatchObject({ kind: "navigate", href: "/er?blood=1" });
    expect(parseCommand("rah-veer")).toMatchObject({ kind: "navigate", href: "/audit" });
    expect(parseCommand("bsa63")).toEqual({ kind: "bsa63", incidentId: undefined });
    expect(parseCommand("open bsa63")).toEqual({ kind: "bsa63", incidentId: undefined });
    expect(parseCommand("bsa63 inc-42")).toEqual({ kind: "bsa63", incidentId: "inc-42" });
    expect(parseCommand("replay tangi")).toEqual({ kind: "replay", clip: "B" });
    expect(parseCommand("kavach")).toMatchObject({ kind: "navigate", href: "/vision#kavach" });
    expect(parseCommand("odisha policy")).toMatchObject({ kind: "navigate", href: "/#odisha-dpi" });
    expect(parseCommand("judge verify")).toEqual({ kind: "judge_verify" });
  });

  it("keeps Rule 01 truthful Tangi 2W Clip B copy and live-filters presets", () => {
    const clipBPreset = OMNIBOX_PRESETS.find((p) => p.command === "replay B");
    expect(clipBPreset?.description).toBe("Replay NH-16 Tangi 2W ejection clip B");
    for (const p of OMNIBOX_PRESETS) {
      expect(p.description.toUpperCase()).not.toContain("CADP");
    }
    expect(filterPresets("veera").map((p) => p.command)).toContain("preempt veera");
    expect(filterPresets("sanjaya").map((p) => p.command)).toContain("sanjaya geojson");
    expect(filterPresets("kavach").map((p) => p.command)).toContain("kavach");
  });

  it("filters criticalP1 incidents, guards Null-Island/!gps_fix AIS-140 packets, and persists triage.updated", () => {
    let s = emptyLiveState();
    const p1Ev = parseEnvelope(
      "incident.detected",
      JSON.stringify({
        event_id: "ev-p1",
        type: "incident.detected",
        incident_id: "inc-p1",
        ts_ms: 10,
        payload: { lat: 20.1, lon: 85.6, predicted_iss_tier: "CRITICAL_25_PLUS", status: "DETECTED" },
      }),
    )!;
    const p2Ev = parseEnvelope(
      "incident.detected",
      JSON.stringify({
        event_id: "ev-p2",
        type: "incident.detected",
        incident_id: "inc-p2",
        ts_ms: 11,
        payload: { lat: 20.2, lon: 85.7, predicted_iss_tier: "MODERATE_9_15", status: "DETECTED" },
      }),
    )!;
    const triageEv = parseEnvelope(
      "triage.updated",
      JSON.stringify({
        event_id: "ev-tr",
        type: "triage.updated",
        incident_id: "inc-p1",
        ts_ms: 12,
        payload: { fsm_node: "DONE", fsm_answers: { Q1_AIRWAY: "NO" }, airway_compromised: true },
      }),
    )!;
    const badGps = parseEnvelope(
      "ais140.packet",
      JSON.stringify({
        event_id: "ev-gps-bad",
        type: "ais140.packet",
        ts_ms: 13,
        payload: { vrn: "OD05BAD0001", lat: 0, lon: 0, gps_fix: false },
      }),
    )!;
    const goodGps = parseEnvelope(
      "ais140.packet",
      JSON.stringify({
        event_id: "ev-gps-ok",
        type: "ais140.packet",
        ts_ms: 14,
        payload: { vrn: "OD05AW7721", lat: 20.05, lon: 85.47, gps_fix: true },
      }),
    )!;
    s = [p1Ev, p2Ev, triageEv, badGps, goodGps].reduce(reduceEvent, s);
    expect(criticalIncidents(s).map((i) => i.incident_id)).toEqual(["inc-p1"]);
    expect(s.incidents["inc-p1"]?.triage).toMatchObject({
      fsm_node: "DONE",
      fsm_answers: { Q1_AIRWAY: "NO" },
      airway_compromised: true,
    });
    expect(s.ambulances["OD05BAD0001"]).toBeUndefined();
    expect(s.ambulances["OD05AW7721"]).toBeDefined();

    const tpl = countTplReady(SEED_HOSPITALS);
    expect(tpl.total).toBe(18);
    expect(tpl.ready).toBe(tpl.definitiveReady + tpl.chcReady);
  });
});
