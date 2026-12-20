/** Pure omnibox command grammar → intent. Side effects live in components/shell/use-omnibox.ts. */

export type Intent =
  | { kind: "replay"; clip: string }
  | { kind: "ct"; hospitalQuery: string; functional: boolean }
  | { kind: "approve"; caseId: string; edarVictimId?: string }
  | { kind: "audit"; incidentId: string }
  | { kind: "ais140" }
  | { kind: "rakshak_dispatch" }
  | { kind: "preempt"; triggerVeera: boolean }
  | { kind: "sanjaya" }
  | { kind: "bsa63"; incidentId?: string }
  | { kind: "navigate"; href: string; label: string }
  | { kind: "judge_verify" }
  | { kind: "help" }
  | { kind: "unknown"; text: string };

export interface OmniboxPreset {
  command: string;
  description: string;
  keywords: string;
}

export const OMNIBOX_PRESETS: readonly OmniboxPreset[] = [
  {
    command: "judge verify",
    description: "Open 100-point CoERS jury verify checklist (⌘J)",
    keywords: "rubric checklist marks coers verify",
  },
  {
    command: "open console",
    description: "Open NH-16 live trauma mesh console",
    keywords: "mesh map corridor dashboard",
  },
  {
    command: "open vision",
    description: "Open YOLO11n, IMU & survival ML lab",
    keywords: "yolo imu tcn staging ml",
  },
  {
    command: "replay B",
    description: "Replay NH-16 Tangi 2W ejection clip B",
    keywords: "simulator dashcam tangi ejection",
  },
  {
    command: "ais140",
    description: "Inject live AIS-140 $EPB emergency frame (API-02)",
    keywords: "epb vltd sta packet ingest api-02",
  },
  {
    command: "dispatch rakshak",
    description: "Mobilize nearest 3 Odisha Rakshaks ≤1.5 km (API-06)",
    keywords: "rakshak rtree dispatch responder api-06",
  },
  {
    command: "preempt veera",
    description: "Request 300m ATCS green-wave & VEERA extrication (API-15)",
    keywords: "corridor preempt green wave atcs veera extrication api-15",
  },
  {
    command: "sanjaya geojson",
    description: "Export CoERS Sanjaya & Odisha RATH GeoJSON (API-16)",
    keywords: "sanjaya rath geojson export rfc7946 api-16",
  },
  {
    command: "ct down SCB",
    description: "Inject SCB Cuttack CT scanner outage (API-07)",
    keywords: "chaos ct scanner diversion hospital",
  },
  {
    command: "ct up SCB",
    description: "Restore SCB Cuttack CT functional",
    keywords: "restore ct scanner hospital",
  },
  {
    command: "open blood",
    description: "Open ER bay & ABDM UHI e-RaktKosh blood search (API-09)",
    keywords: "er trauma hospital blood raktkosh uhi o-neg api-09",
  },
  {
    command: "open sho",
    description: "Open Police SHO 90s eDAR & PM-RAHAT desk (API-11)",
    keywords: "sho police edar pm-rahat mvaf collector",
  },
  {
    command: "rah-veer",
    description: "Open Zero-PII Rah-Veer ₹25,000 & Merkle ledger (API-12/13)",
    keywords: "audit merkle rah-veer poa jwt ledger api-12 api-13",
  },
  {
    command: "bsa63",
    description: "Open signed BSA 2023 Section 63(4)(c) court PDF (API-14)",
    keywords: "bsa63 court pdf certificate ed25519 api-14",
  },
  {
    command: "kavach",
    description: "Inspect ₹690 Kavach-Tag hardware & CHK1 2G SMS (F-16)",
    keywords: "kavach tag hardware esp32 chk1 2g sms f-16 api-03",
  },
];

export function filterPresets(query: string, defaultLimit = 9): readonly OmniboxPreset[] {
  const q = query.trim().toLowerCase();
  if (!q) return OMNIBOX_PRESETS.slice(0, defaultLimit);
  return OMNIBOX_PRESETS.filter(
    (p) =>
      p.command.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.keywords.toLowerCase().includes(q),
  );
}

const NAV: Array<[RegExp, string, string]> = [
  [/^(overview|platform(?:\s+overview)?|home|landing)$/, "/", "Platform overview"],
  [/^(gazette(?:\s+7662)?|odisha\s+dpi|rule\s*0?4)$/, "/#odisha-dpi", "Odisha AI Gazette 7662"],
  [/^(mesh|live(?:\s+mesh)?|console|dashboard|corridor|map)$/, "/console", "Live mesh"],
  [
    /^(vision(?:\s*(?:&|and)?\s*ml)?(?:\s+lab)?|yolo(?:11n?)?|imu(?:\s+lab)?|staging|ml(?:\s+lab)?)$/,
    "/vision",
    "Vision & ML lab",
  ],
  [/^(kavach(?:-?tag|\s+tag)?|chk1|2g(?:\s+sms)?|f-?16|api-?0?3)$/, "/vision#kavach", "Kavach-Tag & Vision lab"],
  [/^(bystander(?:\s+mobile)?|rakshak(?:\s+pwa)?|phone|mobile)$/, "/bystander", "Bystander mobile"],
  [/^(sim|simulator|judge|replay)$/, "/simulator", "Judge simulator"],
  [/^(er|trauma|hospital)$/, "/er", "ER trauma desk"],
  [/^(blood|e?-?raktkosh|uhi(?:\s+blood)?|api-?0?9)$/, "/er", "ER trauma & e-RaktKosh"],
  [/^(sho|police|edar|pm-?rahat|api-?11)$/, "/sho", "SHO eDAR desk"],
  [/^(audit|merkle|ledger)$/, "/audit", "Audit explorer"],
  [/^(rah-?veer|rah\s+veer|poa|good\s+samaritan|api-?12|api-?13)$/, "/audit", "Rah-Veer & Merkle ledger"],
  [/^(bench|benchmarks?|eval|rule\s*0?2|api-?18)$/, "/benchmarks", "Honest benchmarks"],
];

export const OMNIBOX_EXAMPLES = [
  "judge verify",
  "replay B",
  "ais140",
  "dispatch rakshak",
  "preempt veera",
  "sanjaya geojson",
  "ct down SCB",
  "bsa63",
];

export function parseCommand(input: string): Intent {
  const text = input.trim().replace(/\s+/g, " ");
  const lower = text.toLowerCase();
  if (!lower) return { kind: "unknown", text };
  if (lower === "help" || lower === "?") return { kind: "help" };
  if (/^(?:judge\s+verify|verify\s+(?:rubric|checklist|all)|rubric|checklist)$/.test(lower)) {
    return { kind: "judge_verify" };
  }

  if (/^(?:(?:inject|send|test)\s+)?(?:\$?epb|ais-?140(?:\s+\$?epb)?|api-?0?2)$/.test(lower)) {
    return { kind: "ais140" };
  }

  if (
    /^(?:(?:dispatch|mobiliz[es]|alert|nearest)\s+rakshaks?|rakshaks?\s+(?:dispatch|rtree|r-tree|nearest)|api-?0?6)$/.test(
      lower,
    )
  ) {
    return { kind: "rakshak_dispatch" };
  }

  if (
    /^(?:(?:corridor\s+)?preempt(?:\s+veera)?|green[\s-]wave(?:\s+veera)?|atcs(?:\s+preempt)?|veera(?:\s+extrication)?|extrication|api-?15)$/.test(
      lower,
    )
  ) {
    return { kind: "preempt", triggerVeera: /veera|extricat/.test(lower) };
  }

  if (/^(?:(?:export|open|download)\s+)?(?:sanjaya(?:[\s/-]*rath)?(?:\s+geojson)?|rath(?:\s+geojson)?|geojson|api-?16)$/.test(lower)) {
    return { kind: "sanjaya" };
  }

  let m = /^(?:bsa[\s-]?63|court\s+pdf|sec(?:tion)?\s*63|api-?14)(?:\s+(\S+))?$/i.exec(text);
  if (m) return { kind: "bsa63", incidentId: m[1] };

  m = /^(?:replay|run|play)\s+(?:clip\s+)?([a-f])$/i.exec(text);
  if (m) return { kind: "replay", clip: m[1]!.toUpperCase() };

  m = /^ct\s+(down|up|off|on|fail(?:ed)?|ok|restore)\s+(.+)$/i.exec(text);
  if (m) {
    const verb = m[1]!.toLowerCase();
    return { kind: "ct", hospitalQuery: m[2]!.trim(), functional: ["up", "on", "ok", "restore"].includes(verb) };
  }

  m = /^approve\s+(\S+)(?:\s+(\S+))?$/i.exec(text);
  if (m) return { kind: "approve", caseId: m[1]!, edarVictimId: m[2] };

  m = /^(?:audit|verify|proof)\s+(\S+)$/i.exec(text);
  if (m) return { kind: "audit", incidentId: m[1]! };

  m = /^(?:open|go(?:\s+to)?|show|inspect)\s+(.+)$/i.exec(lower);
  const target = (m ? m[1]! : lower).trim();
  if (/^(?:judge\s+verify|rubric|checklist)$/.test(target)) {
    return { kind: "judge_verify" };
  }
  for (const [re, href, label] of NAV) if (re.test(target)) return { kind: "navigate", href, label };

  return { kind: "unknown", text };
}
