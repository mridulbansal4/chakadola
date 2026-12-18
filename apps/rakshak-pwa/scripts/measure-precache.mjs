#!/usr/bin/env node
/**
 * Post-build budget gate: sums every URL in the generated Workbox precache manifest (dist/sw.js)
 * and fails the build if the offline precache is >= 12 MB. Also reports gzip estimates and the
 * runtime-cached ORT WASM separately (it is outside the precache by design).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const BUDGET = 12 * 1024 * 1024;
const sw = readFileSync(join(DIST, 'sw.js'), 'utf8');
const urls = [...new Set([...sw.matchAll(/url:\s*"([^"]+)"/g)].map((m) => m[1]))];
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;
const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;

const groups = {};
let total = 0;
let gz = 0;
for (const u of urls) {
  const f = join(DIST, decodeURIComponent(u.split('?')[0]));
  if (!existsSync(f)) continue;
  const buf = readFileSync(f);
  const g = /\.(woff2|png|onnx|opus|ogg|mp3|webm)$/.test(f) ? buf.length : gzipSync(buf).length;
  const kind = /\.woff2$/.test(u) ? 'fonts (woff2)' : /\.(js|css|html)$/.test(u) ? 'app shell' : /\.onnx$/.test(u) ? 'TCN model' : /audio\//.test(u) ? 'ATLS audio bank' : 'icons / manifest / json';
  groups[kind] = (groups[kind] ?? 0) + buf.length;
  total += buf.length;
  gz += g;
}

let ort = 0;
const ortDir = join(DIST, 'ort');
if (existsSync(ortDir)) for (const f of readdirSync(ortDir)) ort += statSync(join(ortDir, f)).size;

console.log('\n[precache] Workbox precache manifest:', urls.length, 'entries');
for (const [k, v] of Object.entries(groups).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(26)} ${kb(v).padStart(12)}`);
console.log(`  ${'TOTAL (raw, as stored)'.padEnd(26)} ${mb(total).padStart(12)}   (gzip on wire ~ ${mb(gz)})`);
console.log(`  budget                     ${mb(BUDGET).padStart(12)}   headroom ${mb(BUDGET - total)}`);
console.log(`  runtime-cached ORT WASM    ${mb(ort).padStart(12)}   (CacheFirst on first TCN use; not precached)\n`);
if (total >= BUDGET) {
  console.error('[precache] FAIL: offline precache exceeds 12 MB budget');
  process.exit(1);
}
