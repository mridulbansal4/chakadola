/**
 * Normaliser for GET /api/v1/eval/stratified (CoERS Rule 02). Never invents numbers: unknown
 * conditions render as "not measured" and only numeric fields the gateway returned are shown.
 */
type Obj = Record<string, unknown>;

export const CONDITIONS: Array<{ key: string; label: string; aliases: string[] }> = [
  { key: "DAY", label: "Day", aliases: ["day", "daylight", "clear_day"] },
  { key: "NIGHT_GLARE", label: "Night glare", aliases: ["night_glare", "night", "night_dry"] },
  { key: "MONSOON_RAIN", label: "Monsoon rain", aliases: ["monsoon_rain", "rain", "monsoon"] },
  { key: "FOG", label: "Fog", aliases: ["fog", "dense_fog", "haze", "winter_fog"] },
  { key: "RURAL_DEAD_ZONE", label: "Rural dead zone", aliases: ["rural_dead_zone", "rural", "dead_zone", "rural_2g"] },
];

export interface EvalRow {
  condition: string;
  label: string;
  metrics: Record<string, number>;
  notes: string | null;
  measured: boolean;
}

export interface EvalTable {
  rows: EvalRow[];
  columns: string[];
  synthetic: boolean | null;
  source: string | null;
  generated_at: string | null;
}

const canon = (s: string) => s.trim().toLowerCase().replace(/[\s-]+/g, "_");

function rowsFrom(raw: unknown): Array<[string, Obj]> {
  const o = (raw && typeof raw === "object" ? raw : {}) as Obj;
  const list = Array.isArray(raw) ? raw : (o.conditions ?? o.strata ?? o.rows ?? o.results ?? o.by_condition);
  if (Array.isArray(list)) {
    return list
      .filter((r): r is Obj => !!r && typeof r === "object")
      .map((r) => [String(r.condition ?? r.stratum ?? r.name ?? ""), r]);
  }
  if (list && typeof list === "object") {
    return Object.entries(list as Obj).filter(([, v]) => v && typeof v === "object") as Array<[string, Obj]>;
  }
  return [];
}

export function normalizeEval(raw: unknown): EvalTable {
  const o = (raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {}) as Obj;
  const byKey = new Map<string, Obj>();
  for (const [name, r] of rowsFrom(raw)) {
    const c = canon(name);
    const def = CONDITIONS.find((d) => canon(d.key) === c || d.aliases.includes(c));
    byKey.set(def ? def.key : name.toUpperCase(), r);
  }
  const extraKeys = [...byKey.keys()].filter((k) => !CONDITIONS.some((d) => d.key === k));
  const order = [...CONDITIONS.map((d) => ({ key: d.key, label: d.label })), ...extraKeys.map((k) => ({ key: k, label: k }))];
  const columns = new Set<string>();
  const rows: EvalRow[] = order.map(({ key, label }) => {
    const r = byKey.get(key);
    const metrics: Record<string, number> = {};
    if (r) {
      const src = (r.metrics && typeof r.metrics === "object" ? r.metrics : r) as Obj;
      for (const [k, v] of Object.entries(src)) {
        if (typeof v === "number" && Number.isFinite(v)) {
          metrics[k] = v;
          columns.add(k);
        }
      }
    }
    if (r) foldImuOnly(r, metrics, columns);
    const notes = r && typeof r.notes === "string" ? r.notes
      : r && typeof r.failure_mode === "string" ? r.failure_mode
      : r && typeof r.vision === "string" ? r.vision : null;
    return { condition: key, label, metrics, notes, measured: !!r };
  });
  const synth = o.synthetic ?? o.is_synthetic ?? o.synthetic_data;
  return {
    rows,
    columns: [...columns],
    synthetic: typeof synth === "boolean" ? synth : null,
    source: typeof o.dataset === "string" ? o.dataset : typeof o.source === "string" ? o.source : null,
    generated_at: typeof o.generated_at === "string" ? o.generated_at : null,
  };
}

export function metricLabel(k: string): string {
  const map: Record<string, string> = {
    map50: "mAP@50", map_50: "mAP@50", f1: "F1", tpr: "TPR", fpr: "FPR", auc: "AUC", n: "Samples",
    n_clips: "Clips", recall: "Recall", precision: "Precision", false_alarm_rate: "False alarm rate",
  };
  if (map[k]) return map[k]!;
  const s = k.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Camera-less strata (rural dead zone) report IMU-only recall / false-crash rates: show them in the shared columns. */
function foldImuOnly(r: Obj, metrics: Record<string, number>, columns: Set<string>): void {
  const recall = r.imu_only_crash_recall;
  if (metrics.recall === undefined && typeof recall === "number") {
    metrics.recall = recall;
    columns.add("recall");
  }
  const fprs = Object.entries(r)
    .filter(([k, v]) => /^false_crash_rate_[A-Z_]+$/.test(k) && typeof v === "number")
    .map(([, v]) => v as number);
  if (metrics.fpr === undefined && fprs.length > 0) {
    metrics.fpr = Math.max(...fprs);
    columns.add("fpr");
  }
}
