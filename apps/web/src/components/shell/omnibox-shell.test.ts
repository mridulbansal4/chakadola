import { describe, expect, it } from "vitest";
import { OMNIBOX_PRESETS, filterPresets, parseCommand } from "@/lib/omnibox";

describe("omnibox Wave 2 protocol intents & presets", () => {
  it("parses AIS-140, Rakshak R-tree, ATCS/VEERA, Sanjaya GeoJSON, Blood, Rah-Veer, BSA63 & Kavach", () => {
    expect(parseCommand("ais140")).toEqual({ kind: "ais140" });
    expect(parseCommand("epb")).toEqual({ kind: "ais140" });
    expect(parseCommand("inject $epb")).toEqual({ kind: "ais140" });
    expect(parseCommand("dispatch rakshak")).toEqual({ kind: "rakshak_dispatch" });
    expect(parseCommand("rakshak dispatch")).toEqual({ kind: "rakshak_dispatch" });
    expect(parseCommand("rakshak")).toMatchObject({ kind: "navigate", href: "/bystander" });
    expect(parseCommand("preempt")).toEqual({ kind: "preempt", triggerVeera: false });
    expect(parseCommand("preempt veera")).toEqual({ kind: "preempt", triggerVeera: true });
    expect(parseCommand("veera")).toEqual({ kind: "preempt", triggerVeera: true });
    expect(parseCommand("sanjaya")).toEqual({ kind: "sanjaya" });
    expect(parseCommand("geojson")).toEqual({ kind: "sanjaya" });
    expect(parseCommand("blood")).toMatchObject({ kind: "navigate", href: "/er" });
    expect(parseCommand("open blood")).toMatchObject({ kind: "navigate", href: "/er" });
    expect(parseCommand("rah-veer")).toMatchObject({ kind: "navigate", href: "/audit" });
    expect(parseCommand("bsa63")).toEqual({ kind: "bsa63", incidentId: undefined });
    expect(parseCommand("bsa63 inc-42")).toEqual({ kind: "bsa63", incidentId: "inc-42" });
    expect(parseCommand("kavach")).toMatchObject({ kind: "navigate", href: "/vision#kavach" });
    expect(parseCommand("gazette 7662")).toMatchObject({ kind: "navigate", href: "/#odisha-dpi" });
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
});
