/** Pure omnibox command grammar → intent. Side effects live in components/shell/use-omnibox.ts. */

export type Intent =
  | { kind: "replay"; clip: string }
  | { kind: "ct"; hospitalQuery: string; functional: boolean }
  | { kind: "approve"; caseId: string; edarVictimId?: string }
  | { kind: "audit"; incidentId: string }
  | { kind: "navigate"; href: string; label: string }
  | { kind: "judge_verify" }
  | { kind: "help" }
  | { kind: "unknown"; text: string };

const NAV: Array<[RegExp, string, string]> = [
  [/^(overview|platform(?:\s+overview)?|home|landing)$/, "/", "Platform overview"],
  [/^(mesh|live(?:\s+mesh)?|console|dashboard|corridor|map)$/, "/console", "Live mesh"],
  [
    /^(vision(?:\s*(?:&|and)?\s*ml)?(?:\s+lab)?|yolo(?:11n?)?|imu(?:\s+lab)?|staging|ml(?:\s+lab)?)$/,
    "/vision",
    "Vision & ML lab",
  ],
  [/^(bystander(?:\s+mobile)?|rakshak(?:\s+pwa)?|phone|mobile)$/, "/bystander", "Bystander mobile"],
  [/^(sim|simulator|judge|replay)$/, "/simulator", "Judge simulator"],
  [/^(er|trauma|hospital)$/, "/er", "ER trauma desk"],
  [/^(sho|police|edar|pm-?rahat)$/, "/sho", "SHO eDAR desk"],
  [/^(audit|merkle|ledger)$/, "/audit", "Audit explorer"],
  [/^(bench|benchmarks?|eval)$/, "/benchmarks", "Honest benchmarks"],
];

export const OMNIBOX_EXAMPLES = [
  "judge verify",
  "open console",
  "open vision",
  "replay B",
  "ct down SCB",
  "approve <case-id> <edar-id>",
  "open er",
];

export function parseCommand(input: string): Intent {
  const text = input.trim().replace(/\s+/g, " ");
  const lower = text.toLowerCase();
  if (!lower) return { kind: "unknown", text };
  if (lower === "help" || lower === "?") return { kind: "help" };
  if (/^(?:judge\s+verify|verify\s+(?:rubric|checklist|all)|rubric|checklist)$/.test(lower)) {
    return { kind: "judge_verify" };
  }

  let m = /^(?:replay|run|play)\s+(?:clip\s+)?([a-f])$/i.exec(text);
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

  m = /^(?:open|go(?:\s+to)?|show)\s+(.+)$/i.exec(lower);
  const target = (m ? m[1]! : lower).trim();
  if (/^(?:judge\s+verify|rubric|checklist)$/.test(target)) {
    return { kind: "judge_verify" };
  }
  for (const [re, href, label] of NAV) if (re.test(target)) return { kind: "navigate", href, label };

  return { kind: "unknown", text };
}
