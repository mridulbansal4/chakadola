#!/usr/bin/env node
/**
 * Generates CHAKADOLA concentric-eye brand assets from one SVG geometry using @resvg/resvg-js:
 * favicon.svg, favicon.ico (16/32/48 PNG entries), pwa-192x192.png, pwa-512x512.png,
 * maskable-512x512.png, apple-touch-icon.png (180), og-image.png (1200x630).
 * Colors mirror packages/design-tokens/tokens.css (binary assets need literal values).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const PUB = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
mkdirSync(PUB, { recursive: true });

// tokens.css: --bg-canvas, --ink-primary, --brand-vermilion, --bg-canvas-warm, --ink-muted
const C = { canvas: '#FCFCFC', ink: '#1F1F1F', vermilion: '#D9381E', sclera: '#FAF9F9', muted: '#666666' };

/** Eye centred at (cx,cy) with outer radius R (geometry in units of R). */
function eye(cx, cy, R) {
  return [
    `<circle cx="${cx}" cy="${cy}" r="${R * 0.94}" fill="none" stroke="${C.vermilion}" stroke-width="${R * 0.1}"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${R * 0.74}" fill="${C.sclera}" stroke="${C.ink}" stroke-width="${R * 0.07}"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${R * 0.44}" fill="none" stroke="${C.ink}" stroke-width="${R * 0.15}"/>`,
    `<circle cx="${cx}" cy="${cy}" r="${R * 0.19}" fill="${C.ink}"/>`,
  ].join('');
}

function iconSvg(size, { maskable = false } = {}) {
  const R = maskable ? size * 0.36 : size * 0.47; // maskable keeps the eye inside the 80% safe zone
  const bg = maskable
    ? `<rect width="${size}" height="${size}" fill="${C.canvas}"/>`
    : `<rect width="${size}" height="${size}" rx="${size * 0.22}" fill="${C.canvas}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${bg}${eye(size / 2, size / 2, R)}</svg>`;
}

function ogSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${C.canvas}"/>
  <rect x="0" y="0" width="1200" height="8" fill="${C.vermilion}"/>
  ${eye(300, 315, 190)}
  <text x="560" y="270" font-family="Georgia, 'Times New Roman', serif" font-size="96" fill="${C.ink}" letter-spacing="-2">CHAKADOLA</text>
  <text x="562" y="350" font-family="'Nirmala UI', Kalinga, 'Noto Sans Oriya', sans-serif" font-size="52" fill="${C.ink}">ଚକାଡୋଳା · Rakshak</text>
  <text x="562" y="420" font-family="'Segoe UI', 'Plus Jakarta Sans', Arial, sans-serif" font-size="28" fill="${C.muted}">Offline crash SOS · Platinum-10 voice coach</text>
  <text x="562" y="462" font-family="'Segoe UI', 'Plus Jakarta Sans', Arial, sans-serif" font-size="28" fill="${C.muted}">Zero-PII Rah-Veer proof of assistance</text>
</svg>`;
}

const png = (svg, w) => new Resvg(svg, { fitTo: { mode: 'width', value: w }, font: { loadSystemFonts: true, defaultFontFamily: 'Arial' } }).render().asPng();

function ico(entries) {
  const header = Buffer.alloc(6 + entries.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(entries.length, 4);
  let offset = header.length;
  entries.forEach(({ size, data }, i) => {
    const o = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, o);
    header.writeUInt8(size >= 256 ? 0 : size, o + 1);
    header.writeUInt8(0, o + 2);
    header.writeUInt8(0, o + 3);
    header.writeUInt16LE(1, o + 4);
    header.writeUInt16LE(32, o + 6);
    header.writeUInt32LE(data.length, o + 8);
    header.writeUInt32LE(offset, o + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...entries.map((e) => e.data)]);
}

writeFileSync(join(PUB, 'favicon.svg'), iconSvg(64));
writeFileSync(join(PUB, 'favicon.ico'), ico([16, 32, 48].map((s) => ({ size: s, data: png(iconSvg(s), s) }))));
writeFileSync(join(PUB, 'pwa-192x192.png'), png(iconSvg(192), 192));
writeFileSync(join(PUB, 'pwa-512x512.png'), png(iconSvg(512), 512));
writeFileSync(join(PUB, 'maskable-512x512.png'), png(iconSvg(512, { maskable: true }), 512));
writeFileSync(join(PUB, 'apple-touch-icon.png'), png(iconSvg(180, { maskable: true }), 180));
writeFileSync(join(PUB, 'og-image.png'), png(ogSvg(), 1200));
console.log('[brand] wrote favicon.svg/.ico, pwa-192/512, maskable-512, apple-touch-icon, og-image to', PUB);
