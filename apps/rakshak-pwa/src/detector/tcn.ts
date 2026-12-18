/**
 * Optional 1D-TCN crash classifier (M-03) via onnxruntime-web (WASM, locally bundled under /ort/).
 * Consumes public/models/crash_imu_tcn.onnx + crash_imu_tcn.io.json (copied by scripts/sync-assets.mjs
 * from data/models/ when the vision workstream has produced them). If either is absent or ORT cannot
 * initialise (e.g. offline before the runtime was ever cached), callers fall back to the physics gate.
 */
import { CHANNELS, WINDOW_LEN } from './ringBuffer';

export interface TcnIoSpec {
  inputName: string;
  /** 'NCT' => [1, C, T]; 'NTC' => [1, T, C] */
  layout: 'NCT' | 'NTC';
  timesteps: number;
  channels: string[];
  outputName?: string;
  labels: string[];
  crashLabel: string;
  threshold: number;
  mean?: number[];
  std?: number[];
  applySoftmax: boolean;
}

export interface TcnResult {
  pCrash: number;
  probs: Record<string, number>;
}

export interface Classifier {
  readonly backend: string;
  classify(rows: Float32Array[]): Promise<TcnResult>;
}

type Json = Record<string, unknown>;
const asArr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

/** Tolerant parser: the io.json schema is owned by the vision workstream, so accept common shapes. */
export function parseIoSpec(raw: Json): TcnIoSpec {
  const inputs = asArr(raw.inputs ?? raw.input);
  const in0 = (inputs[0] ?? raw.input ?? {}) as Json;
  const shape = asArr(in0.shape).map((d) => (typeof d === 'number' ? d : -1));
  const channels = asArr(in0.channels ?? raw.channels).map(String);
  const ch = channels.length ? channels : [...CHANNELS];
  let layout: 'NCT' | 'NTC' = String(in0.layout ?? raw.layout ?? '').toUpperCase() === 'NTC' ? 'NTC' : 'NCT';
  if (!in0.layout && !raw.layout && shape.length === 3 && shape[2] === ch.length && shape[1] !== ch.length) layout = 'NTC';
  const timesteps = layout === 'NCT' ? (shape[2] ?? -1) : (shape[1] ?? -1);
  const outputs = asArr(raw.outputs ?? raw.output);
  const out0 = (outputs[0] ?? {}) as Json;
  const labels = asArr(out0.labels ?? raw.labels ?? raw.classes).map(String);
  const norm = (raw.normalization ?? in0.normalization ?? {}) as Json;
  return {
    inputName: String(in0.name ?? 'input'),
    layout,
    timesteps: timesteps > 0 ? timesteps : WINDOW_LEN,
    channels: ch,
    outputName: out0.name ? String(out0.name) : undefined,
    labels: labels.length ? labels : ['NORMAL', 'CRASH'],
    crashLabel: String(raw.crash_label ?? 'CRASH'),
    threshold: typeof raw.threshold === 'number' ? raw.threshold : 0.82,
    mean: asArr(norm.mean).map(Number),
    std: asArr(norm.std).map(Number),
    applySoftmax: String(out0.activation ?? raw.output_activation ?? 'logits').toLowerCase() !== 'softmax',
  };
}

/** Builds the model tensor from ring-buffer rows (pads at the front by repeating the first row). */
export function buildTensor(rows: Float32Array[], spec: TcnIoSpec): Float32Array {
  const T = spec.timesteps;
  const C = spec.channels.length;
  const idx = spec.channels.map((c) => (CHANNELS as readonly string[]).indexOf(c));
  const src = rows.slice(-T);
  const pad = T - src.length;
  const data = new Float32Array(T * C);
  for (let t = 0; t < T; t++) {
    const r = src[Math.max(0, t - pad)] ?? new Float32Array(CHANNELS.length);
    for (let c = 0; c < C; c++) {
      const k = idx[c] ?? -1;
      let v = k >= 0 ? (r[k] ?? 0) : 0;
      const m = spec.mean?.[c];
      const s = spec.std?.[c];
      if (m !== undefined && s) v = (v - m) / s;
      data[spec.layout === 'NCT' ? c * T + t : t * C + c] = v;
    }
  }
  return data;
}

export function softmax(xs: number[]): number[] {
  const m = Math.max(...xs);
  const e = xs.map((x) => Math.exp(x - m));
  const z = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / z);
}

export async function loadTcnClassifier(base = import.meta.env.BASE_URL): Promise<Classifier | null> {
  try {
    const [ioRes, modelRes] = await Promise.all([
      fetch(`${base}models/crash_imu_tcn.io.json`),
      fetch(`${base}models/crash_imu_tcn.onnx`),
    ]);
    if (!ioRes.ok || !modelRes.ok) return null;
    const ct = modelRes.headers.get('content-type') ?? '';
    if (ct.includes('text/html')) return null; // SPA fallback, not a model
    const spec = parseIoSpec((await ioRes.json()) as Json);
    const bytes = new Uint8Array(await modelRes.arrayBuffer());
    const ort = await import('onnxruntime-web/wasm');
    ort.env.wasm.wasmPaths = `${base}ort/`;
    ort.env.wasm.numThreads = 1;
    const session = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });
    const outName = spec.outputName ?? session.outputNames[0] ?? 'output';
    return {
      backend: 'tcn-onnx-wasm',
      async classify(rows) {
        const data = buildTensor(rows, spec);
        const C = spec.channels.length;
        const dims = spec.layout === 'NCT' ? [1, C, spec.timesteps] : [1, spec.timesteps, C];
        const feeds = { [spec.inputName]: new ort.Tensor('float32', data, dims) };
        const out = await session.run(feeds);
        const raw = Array.from((out[outName]?.data ?? []) as Float32Array, Number);
        const p = spec.applySoftmax && raw.length > 1 ? softmax(raw) : raw.length === 1 ? [1 - (raw[0] ?? 0), raw[0] ?? 0] : raw;
        const labels = raw.length === 1 ? ['NOT_CRASH', spec.crashLabel] : spec.labels;
        const probs: Record<string, number> = {};
        labels.forEach((l, i) => (probs[l] = p[i] ?? 0));
        return { pCrash: probs[spec.crashLabel] ?? 0, probs };
      },
    };
  } catch (err) {
    console.warn('[tcn] model unavailable, using physics gate:', err);
    return null;
  }
}
