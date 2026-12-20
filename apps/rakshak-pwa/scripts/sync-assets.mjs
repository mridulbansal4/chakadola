#!/usr/bin/env node
/**
 * prebuild / pretest / typecheck asset sync for @chakadola/rakshak-pwa.
 *  1. ai/prompts/atls_protocol.json (locked ATLS catalog, orchestrator workstream) -> validated + normalised
 *     into src/clinical/generated/atls_locked.json (bundled). Missing en/hi/or/ta for any id => build FAILS.
 *  2. data/models/crash_imu_tcn.io.json (+ .onnx if not already dropped in public/models) -> public/models/
 *  3. onnxruntime-web WASM runtime -> public/ort/ (local wasmPaths, works offline once cached)
 *  4. Optional pre-rendered ATLS audio bank (ai/prompts/audio/<lang>/<id>.(opus|ogg|wav)) -> public/audio/
 *  5. Brand assets generated if missing.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = resolve(APP, '..', '..');
const quiet = process.argv.includes('--quiet');
const log = (...a) => !quiet && console.log('[sync-assets]', ...a);
const LANGS = ['en', 'hi', 'or', 'ta'];
const FSM_IDS = [
  'ATLS_START_SCENE_SAFETY', 'ATLS_Q1_AIRWAY', 'ATLS_ACT_JAW_THRUST', 'ATLS_Q2_HEMORRHAGE', 'ATLS_ACT_DIRECT_PRESSURE',
  'ATLS_Q3_UNCONSCIOUS', 'ATLS_ACT_DO_NOT_REMOVE_HELMET', 'ATLS_ACT_RECOVERY_POSITION', 'ATLS_Q4_ENTRAPPED',
  'ATLS_ACT_DO_NOT_MOVE_ENTRAPPED', 'ATLS_ACT_DO_NOT_MOVE', 'ATLS_ACT_NO_WATER_NO_MEDS', 'ATLS_ACT_FIRE_EVACUATE',
  'ATLS_ACT_KEEP_WARM_WAIT', 'ATLS_CLARIFY_YES_NO', 'ATLS_DONE_HANDOVER',
];

// ---------------- 1. ATLS catalog ----------------
function langText(e) {
  const pools = [e.text, e.display, e.copy, e.i18n, e.localized, e.translations, e.display_copy, e];
  const out = {};
  for (const l of LANGS) {
    for (const p of pools) {
      if (!p || typeof p !== 'object') continue;
      const v = p[l] ?? p[`${l}-IN`] ?? p[`${l}_IN`];
      const s = typeof v === 'string' ? v : v && typeof v === 'object' ? (v.text ?? v.display ?? v.copy) : undefined;
      if (typeof s === 'string' && s.trim()) { out[l] = s.trim(); break; }
    }
  }
  return out;
}

function entriesOf(raw) {
  const pick = raw.protocols ?? raw.nodes ?? raw.prompts ?? raw.entries ?? raw.catalog ?? raw.protocol ?? raw;
  if (Array.isArray(pick)) return pick.map((e) => ({ ...e, id: e.id ?? e.protocol_id ?? e.prompt_id ?? e.node_id }));
  return Object.entries(pick)
    .filter(([, v]) => v && typeof v === 'object')
    .map(([k, v]) => ({ ...v, id: v.id ?? v.protocol_id ?? k }));
}

function syncCatalog() {
  const src = join(ROOT, 'ai', 'prompts', 'atls_protocol.json');
  const outDir = join(APP, 'src', 'clinical', 'generated');
  mkdirSync(outDir, { recursive: true });
  const out = join(outDir, 'atls_locked.json');
  if (!existsSync(src)) {
    writeFileSync(out, JSON.stringify({ locked: false, entries: [], fsm_map: {} }, null, 2) + '\n');
    log('ai/prompts/atls_protocol.json absent -> built-in catalog (pending lock)');
    return;
  }
  const buf = readFileSync(src);
  const raw = JSON.parse(buf.toString('utf8'));
  const entries = entriesOf(raw).filter((e) => typeof e.id === 'string');
  if (entries.length === 0) throw new Error('atls_protocol.json: no entries with an id found');
  const errors = [];
  const normalised = entries.map((e) => {
    const text = langText(e);
    const missing = LANGS.filter((l) => !text[l]);
    if (missing.length) errors.push(`${e.id}: missing ${missing.join(',')}`);
    return { id: e.id, kind: e.kind ?? e.type ?? e.node_type, text, fsm_node: e.fsm_node ?? e.node ?? e.slot };
  });
  if (errors.length) {
    console.error('[sync-assets] LOCKED CATALOG VALIDATION FAILED (every id needs en/hi/or/ta):\n  ' + errors.join('\n  '));
    process.exit(1);
  }
  // fsm_map: FSM node id -> locked catalog id (exact id, explicit fsm_node field, or aliases file)
  const aliasFile = join(APP, 'src', 'clinical', 'atls_aliases.json');
  const aliases = existsSync(aliasFile) ? JSON.parse(readFileSync(aliasFile, 'utf8')) : {};
  const ids = new Set(normalised.map((e) => e.id));
  const fsm_map = {};
  for (const f of FSM_IDS) {
    const target = ids.has(f) ? f : aliases[f];
    if (target && ids.has(target)) fsm_map[f] = target;
  }
  const unmapped = FSM_IDS.filter((f) => !fsm_map[f]);
  writeFileSync(out, JSON.stringify({
    locked: true,
    source: 'ai/prompts/atls_protocol.json',
    sha256: createHash('sha256').update(buf).digest('hex'),
    version: String(raw.version ?? raw.catalog_version ?? 'locked'),
    review_status: String(raw.clinical_review_status ?? 'PENDING_CLINICIAN_AND_NATIVE_SPEAKER_REVIEW'),
    entries: normalised.map(({ fsm_node, ...e }) => e),
    fsm_map,
  }, null, 2) + '\n');
  log(`locked catalog: ${normalised.length} ids validated (en/hi/or/ta); FSM nodes mapped ${FSM_IDS.length - unmapped.length}/${FSM_IDS.length}`);
  if (unmapped.length) log('  unmapped FSM nodes fall back to built-in text (add to src/clinical/atls_aliases.json):', unmapped.join(', '));
}

// ---------------- 2. model + io spec ----------------
function syncModel() {
  const dst = join(APP, 'public', 'models');
  mkdirSync(dst, { recursive: true });
  for (const f of ['crash_imu_tcn.io.json', 'crash_imu_tcn.onnx']) {
    const s = join(ROOT, 'data', 'models', f);
    if (existsSync(s) && !existsSync(join(dst, f))) { copyFileSync(s, join(dst, f)); log('copied', f); }
  }
  const has = existsSync(join(dst, 'crash_imu_tcn.onnx'));
  log(has ? 'TCN model present -> ONNX path enabled' : 'TCN model absent -> physics gate fallback');
}

// ---------------- 3. ORT wasm ----------------
function syncOrt() {
  const dist = join(APP, 'node_modules', 'onnxruntime-web', 'dist');
  const dst = join(APP, 'public', 'ort');
  mkdirSync(dst, { recursive: true });
  for (const f of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) {
    const s = join(dist, f);
    if (!existsSync(s)) { log('WARN missing', s); continue; }
    if (!existsSync(join(dst, f)) || statSync(join(dst, f)).size !== statSync(s).size) copyFileSync(s, join(dst, f));
  }
}

// ---------------- 4. optional audio bank ----------------
function syncAudio() {
  // orchestrator AUDIO_BANK_DIR default is data/audio_bank/<lang>/<protocol_id>.<ext>
  const src = [join(ROOT, 'data', 'audio_bank'), join(ROOT, 'ai', 'prompts', 'audio')].find((d) => existsSync(d)) ?? '';
  const dst = join(APP, 'public', 'audio');
  const manifest = {};
  if (src) {
    let bytes = 0;
    for (const lang of readdirSync(src).filter((l) => LANGS.includes(l))) {
      mkdirSync(join(dst, lang), { recursive: true });
      for (const f of readdirSync(join(src, lang)).filter((x) => /\.(opus|ogg|wav|webm|mp3)$/i.test(x))) {
        bytes += statSync(join(src, lang, f)).size;
        if (bytes > 8 * 1024 * 1024) { log('audio bank exceeds 8 MB budget; truncated'); break; }
        copyFileSync(join(src, lang, f), join(dst, lang, f));
        (manifest[lang] ??= {})[f.replace(/\.[^.]+$/, '')] = `audio/${lang}/${f}`;
      }
    }
    log('audio bank copied:', (bytes / 1024).toFixed(0), 'KB');
  }
  mkdirSync(dst, { recursive: true });
  writeFileSync(join(dst, 'manifest.json'), JSON.stringify(manifest) + '\n');
}

// ---------------- 5. brand assets ----------------
function syncBrand() {
  if (existsSync(join(APP, 'public', 'pwa-512x512.png')) && existsSync(join(APP, 'public', 'og-image.png'))) return;
  const r = spawnSync(process.execPath, [join(APP, 'scripts', 'gen-brand-assets.mjs')], { stdio: 'inherit' });
  if (r.status !== 0) log('WARN brand asset generation failed');
}

syncCatalog();
syncModel();
syncOrt();
syncAudio();
syncBrand();
