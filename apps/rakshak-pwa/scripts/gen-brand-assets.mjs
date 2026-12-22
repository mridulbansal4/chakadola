#!/usr/bin/env node
/**
 * Master Sovereign Brand & Logo Compiler for CHAKADOLA (ଚକାଡୋଳା)
 *
 * Synthesizes:
 *   1. Palantir architectural minimalism (circle poised above a 30° isometric V-pedestal + custom-kerned foundry wordmark)
 *   2. Mahaprabhu Shree Jagannath's Eyelid-Less Chakadola Eye (Hingula Vermilion Chaka ring, Shankha porcelain sclera,
 *      Nilamadhaba sapphire-obsidian pupil, 8-spoked Puri Nilachakra Subarna-Gold bezel, and Bada-Danda / Tilaka split chevron)
 *   3. Project & Motive Semiotics (24x7 Crash AI Eye + 60-Min Golden-Hour Reticle & Medical Trauma Cross + 2-Lane NH-16 Corridor)
 *   4. Apple Industrial Design & Adobe Optical Craft (Grade-5 anodized titanium bevels, dual-hemisphere sapphire lens specular
 *      arcs, convex radial sclera dome, feTurbulence micro-grain surface texture, and 100% pure vector Bézier letterforms
 *      for BOTH English "CHAKADOLA" and authentic OpenType-shaped Odia "ଚକାଡୋଳା" - zero font-shaping variance anywhere!)
 *
 * Outputs deterministic SVG & PNG masters across:
 *   - packages/design-tokens/brand/
 *   - apps/rakshak-pwa/public/
 *   - apps/web/public/
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const PWA_PUB = resolve(SCRIPT_DIR, '..', 'public');
const ROOT = resolve(SCRIPT_DIR, '..', '..', '..');
const WEB_PUB = resolve(ROOT, 'apps', 'web', 'public');
const WEB_BRAND = resolve(WEB_PUB, 'brand');
const BRAND_DIR = resolve(ROOT, 'packages', 'design-tokens', 'brand');
const BRAND_PNG = resolve(BRAND_DIR, 'png');

for (const dir of [PWA_PUB, WEB_PUB, WEB_BRAND, BRAND_DIR, BRAND_PNG]) {
  mkdirSync(dir, { recursive: true });
}

// ============================================================================
// 1A. AUTHENTIC OPENTYPE-SHAPED ODIA VECTOR OUTLINES FOR "ଚକାଡୋଳା"
//     Shaped via DirectWrite ory2 (ଚ + କା + େ + ଡ + ା + ଳା) - zero font dependency!
//     Origin Bounds: X=3.9..420.1 (W=416.2), Y=35.1..109.4 (H=74.3)
// ============================================================================
const ODIA_GLYPH_RAW = {
  minX: 3.9,
  minY: 35.1,
  w: 416.2,
  h: 74.3,
  d: 'M34.5,79.8C32.2,79.8 30.3,80.6 29,82.3 27.7,84 27,86.6 27,90 27,93.4 27.6,95.9 28.9,97.7 30.2,99.4 32,100.2 34.4,100.2 36.7,100.2 38.5,99.4 39.8,97.8 41.1,96.1 41.8,93.5 41.8,89.9 41.8,86.7 41.2,84.2 40,82.4 38.8,80.7 37,79.8 34.5,79.8z M35.3,35.1C39.7,35.1 43.8,35.8 47.6,37 51.4,38.3 54.6,40.1 57.4,42.4 60.1,44.7 62.3,47.5 63.9,50.8 65.4,54 66.2,57.6 66.2,61.5 66.2,62.9 66.1,64.4 65.9,65.9 65.6,67.5 65.2,69.4 64.6,71.7L53.1,68.7C53.4,67.6 53.6,66.6 53.7,65.5 53.8,64.4 53.9,63.3 53.9,62.3 53.9,59.6 53.5,57.1 52.7,54.9 51.9,52.6 50.7,50.7 49.2,49 47.6,47.4 45.8,46.2 43.6,45.3 41.3,44.4 38.8,43.9 36,43.9 33.2,43.9 30.5,44.4 28.1,45.3 25.7,46.1 23.6,47.4 21.9,49 20.1,50.5 18.7,52.4 17.7,54.6 16.7,56.8 16.2,59.2 16.2,61.8 16.2,64.7 16.9,67 18.3,68.6 19.8,70.2 22.1,70.9 25.2,70.9L34.3,70.9C37.5,70.9 40.3,71.4 42.7,72.4 45.1,73.4 47.1,74.8 48.7,76.5 50.3,78.2 51.5,80.2 52.3,82.6 53.1,84.9 53.5,87.4 53.5,90.1 53.5,93 53.1,95.5 52.2,97.9 51.4,100.2 50.1,102.2 48.5,103.9 46.8,105.5 44.8,106.8 42.5,107.7 40.1,108.6 37.4,109.1 34.5,109.1 31.5,109.1 28.8,108.6 26.4,107.7 24,106.8 22,105.6 20.4,104 18.7,102.4 17.5,100.5 16.6,98.3 15.7,96.1 15.3,93.7 15.3,91.1 15.3,89.1 15.6,87.1 16.1,85.2 16.6,83.3 17.5,81.5 18.7,79.6L18.6,79.4C13.9,78.8 10.2,77.1 7.7,74.3 5.2,71.5 3.9,67.5 3.9,62.4 3.9,58.3 4.7,54.5 6.3,51.1 7.9,47.8 10.1,44.9 12.9,42.5 15.7,40.2 19.1,38.3 22.9,37 26.7,35.8 30.8,35.1 35.3,35.1z M96.7,78.6C95.5,78.6 94.5,79.1 93.7,80.2 92.9,81.2 92.5,82.9 92.5,85 92.5,87.1 92.9,88.6 93.7,89.7 94.4,90.8 95.4,91.4 96.6,91.4 97.8,91.4 98.8,90.8 99.6,89.7 100.3,88.6 100.7,87 100.7,85 100.7,82.9 100.3,81.3 99.6,80.2 98.8,79.1 97.9,78.6 96.7,78.6z M106.3,35.1C111,35.1 115.4,35.7 119.4,37 123.4,38.3 126.9,40.1 129.8,42.3 132.7,44.6 135,47.3 136.7,50.5 138.3,53.7 139.2,57.2 139.2,61 139.2,62.6 139,64.2 138.7,65.9 138.4,67.6 137.9,69.3 137.3,70.9L126,67.6C126.3,66.7 126.5,65.8 126.7,64.8 126.8,63.8 126.9,62.9 126.9,61.9 126.9,59.3 126.4,56.9 125.5,54.7 124.6,52.5 123.3,50.6 121.6,49 119.8,47.4 117.8,46.2 115.3,45.3 112.8,44.4 110,43.9 106.9,43.9 103.9,43.9 101.1,44.4 98.6,45.2 96.1,46 94,47.2 92.1,48.7 90.3,50.2 88.9,52 87.9,54.2 86.8,56.3 86.3,58.6 86.3,61.2 86.3,62.5 86.5,63.7 86.7,64.8 87,65.9 87.4,66.9 88,67.7 88.5,68.6 89.3,69.2 90.1,69.7 91,70.2 92,70.4 93.2,70.4L114.7,70.4C116.8,70.4 118.6,70.6 120.2,70.9 121.8,71.3 123.2,71.9 124.4,72.8 125.5,73.7 126.4,74.9 127.1,76.4 127.7,77.9 128,79.9 128,82.2L128,107.9 116.6,107.9 116.6,83.1C116.6,82.1 116.5,81.3 116.4,80.7 116.3,80.1 116.1,79.7 115.9,79.4 115.6,79.1 115.3,78.9 114.9,78.9 114.5,78.8 114,78.8 113.4,78.8L111.1,78.8 111.1,107.9 100.3,107.9 100.3,98.6 100,98.6C98.4,99.2 96.7,99.5 95.1,99.5 93.3,99.5 91.5,99.2 89.8,98.5 88.1,97.8 86.7,96.8 85.4,95.5 84.1,94.3 83.1,92.8 82.4,91.1 81.6,89.3 81.2,87.5 81.2,85.4 81.2,82.5 82.1,79.9 83.7,77.7L83.7,77.5C82,76.7 80.5,75.8 79.3,74.7 78.1,73.6 77.1,72.3 76.3,70.9 75.5,69.5 74.9,67.9 74.6,66.3 74.2,64.7 74,63 74,61.3 74,57.5 74.8,54 76.4,50.8 78,47.6 80.2,44.8 83.1,42.5 86,40.2 89.4,38.4 93.3,37.1 97.3,35.8 101.6,35.1 106.3,35.1z M149.9,35.1L162.1,35.1 162.1,107.9 149.9,107.9 149.9,35.1z M193.1,76.2C191.9,76.2 190.8,76.3 189.6,76.6 188.3,76.8 187.2,77.1 186,77.5 186.4,80.6 187,83.5 188,86.3 188.9,89 190.1,91.4 191.5,93.5 192.9,95.5 194.5,97.2 196.3,98.4 198,99.6 199.9,100.2 201.8,100.2 203.9,100.2 205.5,99.5 206.6,98.1 207.7,96.7 208.2,94.7 208.2,92.1 208.2,89.8 207.8,87.8 207,85.8 206.2,83.9 205.1,82.2 203.7,80.8 202.3,79.4 200.7,78.3 198.9,77.4 197.1,76.6 195.1,76.2 193.1,76.2z M202.9,35.1C206.7,35.1 210.2,35.8 213.4,37 216.6,38.3 219.6,40.3 222.5,42.9L215.1,50.7C213.3,48.7 211.3,47 209.1,45.8 207,44.5 204.7,43.9 202.2,43.9 199.8,43.9 197.6,44.6 195.6,45.9 193.7,47.2 192,49 190.6,51.2 189.2,53.4 188.1,56 187.3,59 186.5,61.9 186.1,65 185.9,68.3 188.3,67.7 190.8,67.4 193.4,67.4 197.1,67.4 200.7,68.1 204,69.3 207.2,70.6 210.1,72.3 212.6,74.5 215,76.6 216.9,79.2 218.3,82.2 219.7,85.1 220.4,88.3 220.4,91.7 220.4,94.3 220,96.7 219.2,98.8 218.3,100.9 217.1,102.8 215.5,104.3 213.9,105.8 212,107 209.7,107.8 207.4,108.7 204.8,109.1 201.9,109.1 197.3,109.1 193.3,108.1 189.7,106.2 186.2,104.2 183.1,101.5 180.7,98.2 178.2,94.8 176.4,90.9 175.1,86.4 173.7,81.9 173.1,77.2 173.1,72.1 173.1,68.8 173.4,65.6 174,62.5 174.5,59.4 175.4,56.5 176.5,53.8 177.6,51 179,48.5 180.7,46.2 182.3,43.9 184.3,42 186.5,40.3 188.7,38.7 191.2,37.4 193.9,36.5 196.7,35.6 199.7,35.1 202.9,35.1z M264.1,35.1C268.8,35.1 273.1,35.7 277.1,37 281.1,38.2 284.6,39.9 287.6,42.2 290.5,44.5 292.8,47.2 294.5,50.4 296.2,53.7 297,57.2 297,61.2 297,62.7 296.9,64.4 296.6,66 296.3,67.7 295.8,69.3 295.1,70.9L283.9,67.6C284.1,66.6 284.4,65.7 284.5,64.8 284.6,63.9 284.7,63 284.7,61.9 284.7,59.2 284.3,56.8 283.4,54.5 282.4,52.3 281.1,50.4 279.4,48.9 277.7,47.3 275.6,46.1 273.1,45.2 270.6,44.4 267.8,43.9 264.7,43.9 261.5,43.9 258.6,44.4 255.9,45.2 253.2,46.1 250.8,47.3 248.9,48.9 246.9,50.5 245.3,52.4 244.2,54.7 243.1,56.9 242.6,59.5 242.6,62.3 242.6,63.4 242.7,64.4 242.8,65.4 243,66.4 243.3,67.4 243.7,68.2 244,69.1 244.5,69.8 245,70.5 245.5,71.1 246.2,71.6 246.9,72 248.1,70.6 249.5,69.2 251,67.9 252.4,66.6 254,65.3 255.7,64.1L262,72.3C260.1,73.7 258.5,75.2 257.3,76.5 256,77.9 255,79.3 254.2,80.6 253.5,81.9 252.9,83.3 252.6,84.6 252.3,86 252.1,87.3 252.1,88.6 252.1,90.6 252.4,92.3 253,93.8 253.6,95.3 254.5,96.6 255.5,97.6 256.6,98.6 257.8,99.4 259.3,99.9 260.7,100.4 262.2,100.7 263.8,100.7 265.3,100.7 266.6,100.5 267.7,100.1 268.9,99.7 269.9,99.2 270.8,98.5 271.6,97.8 272.3,96.9 272.7,96 273.2,95 273.4,93.9 273.4,92.8 273.4,92 273.3,91.1 273,90.3 272.7,89.4 272.2,88.5 271.4,87.5L265.9,93.1 258.8,86.3 276.8,67.9 283.9,74.8 278.7,80.3C282.1,84.4 283.9,88.5 283.9,92.6 283.9,94.9 283.4,97 282.5,99 281.5,101.1 280.2,102.9 278.4,104.4 276.6,106 274.5,107.2 272,108.1 269.4,109 266.6,109.4 263.4,109.4 260.1,109.4 257.1,108.9 254.3,107.9 251.5,106.9 249,105.5 247,103.6 244.9,101.8 243.3,99.5 242.1,97 241,94.4 240.4,91.6 240.4,88.4 240.4,86.9 240.5,85.4 240.8,84 241.1,82.6 241.5,81.3 242,79.9 239.9,79.2 238.1,78.3 236.6,77.1 235.2,75.9 234,74.6 233,73.1 232.1,71.6 231.4,69.9 230.9,68.1 230.5,66.3 230.3,64.4 230.3,62.4 230.3,58.2 231.1,54.5 232.9,51.1 234.6,47.7 237,44.9 240,42.5 243,40.1 246.6,38.3 250.7,37 254.8,35.8 259.3,35.1 264.1,35.1z M307.8,35.1L320,35.1 320,107.9 307.8,107.9 307.8,35.1z M364.1,35.1C368.8,35.1 373.2,35.7 377.2,37 381.2,38.2 384.7,40 387.6,42.3 390.6,44.6 392.9,47.4 394.6,50.6 396.3,53.8 397.1,57.5 397.1,61.5 397.1,63.1 397,64.6 396.7,66.1 396.3,67.6 395.9,69.2 395.2,70.9L384,67.6C384.3,66.5 384.5,65.6 384.6,64.8 384.8,64 384.8,63.1 384.8,62.2 384.8,59.5 384.4,57.1 383.5,54.9 382.6,52.6 381.3,50.7 379.5,49.1 377.8,47.5 375.7,46.2 373.2,45.3 370.7,44.4 367.9,43.9 364.7,43.9 361.7,43.9 358.8,44.4 356.2,45.2 353.6,46.1 351.3,47.2 349.3,48.8 347.3,50.3 345.8,52.2 344.7,54.3 343.5,56.5 343,59 343,61.6 343,63.2 343.2,64.9 343.8,66.4 344.3,68 345.3,69.3 346.6,70.4 347.7,69.7 348.9,69.1 350.2,68.8 351.5,68.4 352.9,68.2 354.5,68.2 356.1,68.2 357.7,68.5 359.1,68.9 360.5,69.4 361.8,70.3 362.9,71.5L363.1,71.5C365.2,69.3 368.1,68.2 371.9,68.2 373.8,68.2 375.6,68.5 377.2,69.1 378.9,69.7 380.4,70.5 381.6,71.7 382.8,72.8 383.8,74.2 384.5,75.9 385.2,77.5 385.5,79.5 385.5,81.6L385.5,107.9 374.8,107.9 374.8,81.2C374.8,79.8 374.5,78.8 373.9,78.1 373.4,77.4 372.6,77.1 371.7,77.1 370.7,77.1 369.9,77.4 369.3,78.1 368.8,78.8 368.5,79.9 368.5,81.4L368.5,107.9 357.7,107.9 357.7,81.2C357.7,79.8 357.4,78.8 356.8,78.1 356.2,77.4 355.4,77.1 354.4,77.1 353.5,77.1 352.7,77.4 352.1,78.1 351.4,78.8 351.1,79.9 351.1,81.4L351.1,107.9 340.4,107.9 340.4,82.5C340.4,81.2 340.5,79.9 340.8,78.7 337.5,77.1 335,74.8 333.3,71.9 331.6,69.1 330.7,65.6 330.7,61.7 330.7,57.7 331.6,54 333.3,50.8 335,47.5 337.3,44.7 340.3,42.4 343.3,40 346.8,38.2 350.9,37 355,35.7 359.4,35.1 364.1,35.1z M407.9,35.1L420.1,35.1 420.1,107.9 407.9,107.9 407.9,35.1z',
};

function renderOdiaVector({ x, y, height, fill }) {
  const s = +(height / ODIA_GLYPH_RAW.h).toFixed(5);
  const w = +(ODIA_GLYPH_RAW.w * s).toFixed(2);
  return {
    width: w,
    svg: `<g transform="translate(${x},${y}) scale(${s}) translate(${-ODIA_GLYPH_RAW.minX},${-ODIA_GLYPH_RAW.minY})" fill="${fill}" fill-rule="nonzero" aria-label="ଚକାଡୋଳା"><path d="${ODIA_GLYPH_RAW.d}"/></g>`,
  };
}

// ============================================================================
// 1B. BESPOKE FOUNDRY VECTOR GLYPHS FOR "CHAKADOLA" (Cap-Height = 100 units)
//     Zero system-font dependency; optical stroke contrast (16.8V / 14.6H);
//     pair-by-pair optical kerning; signature Chakadola focal core inside 'O'.
// ============================================================================
const GLYPHS = {
  C: {
    w: 75,
    d: 'M74.2 30.2C69.2 9.8 57.2-1.8 40.4-1.8 16.4-1.8 0 18.2 0 50S16.4 101.8 40.4 101.8c16.8 0 28.8-11.6 33.8-32L57.2 66.2C53.9 79.8 47.8 86.8 40.1 86.8 26.2 86.8 17.2 72.8 17.2 50S26.2 13.2 40.1 13.2c7.7 0 13.8 7 17.1 20.6Z',
  },
  H: {
    w: 74,
    d: 'M0 0h16.8v42.2h40.4V0H74v100H57.2V56.8H16.8V100H0Z',
  },
  A: {
    w: 82,
    d: 'M32.5 0h17L82 100H64.75L57.7 75.5H24.3L17.25 100H0ZM40 21L28.34 61.5h25.32L42 21Z',
  },
  K: {
    w: 76,
    d: 'M0 0h16.8v45.5L53.8 0h20L36.2 44.8 76 100H55.6L24.8 56.2l-8 9.6V100H0Z',
  },
  D: {
    w: 78,
    d: 'M0 0h33.5C60.5 0 78 18.8 78 50s-17.5 50-44.5 50H0Zm16.8 14.6v70.8h15.7C50.2 85.4 60.8 72.4 60.8 50S50.2 14.6 32.5 14.6Z',
  },
  O: {
    w: 86,
    d: 'M43-1.8C68.8-1.8 86 18.2 86 50s-17.2 51.8-43 51.8S0 81.8 0 50 17.2-1.8 43-1.8Zm0 15C27.8 13.2 17.4 27.2 17.4 50S27.8 86.8 43 86.8 68.6 72.8 68.6 50 58.2 13.2 43 13.2Z',
  },
  L: {
    w: 56,
    d: 'M0 0h16.8v85.2H56V100H0Z',
  },
};

// Pair-kerned wordmark sequence ("CHAKADOLA") with clean negative-space foot separation
const WORD_SEQ = [
  { g: 'C', kernAfter: 13 },
  { g: 'H', kernAfter: 10 },
  { g: 'A', kernAfter: 10 },
  { g: 'K', kernAfter: 5.5 },
  { g: 'A', kernAfter: 11 },
  { g: 'D', kernAfter: 11 },
  { g: 'O', kernAfter: 12.5, isEyeO: true },
  { g: 'L', kernAfter: 4.5 },
  { g: 'A', kernAfter: 0 },
];

function renderWordmark({ x, y, capHeight, fill, oDotFill, extraAttrs = '' }) {
  const scale = capHeight / 100;
  let cursor = 0;
  const parts = [];
  let oCenter = null;

  for (const item of WORD_SEQ) {
    const glyph = GLYPHS[item.g];
    const gx = +(cursor * scale).toFixed(2);
    parts.push(
      `<path transform="translate(${gx},0) scale(${scale.toFixed(4)})" d="${glyph.d}" fill-rule="evenodd"/>`,
    );
    if (item.isEyeO) {
      oCenter = {
        cx: +((cursor + glyph.w / 2) * scale).toFixed(2),
        cy: +(50 * scale).toFixed(2),
        r: +(7.6 * scale).toFixed(2),
      };
    }
    cursor += glyph.w + item.kernAfter;
  }

  const totalWidth = +(cursor * scale).toFixed(2);
  const dotMarkup = oCenter
    ? `<circle cx="${oCenter.cx}" cy="${oCenter.cy}" r="${oCenter.r}" fill="${oDotFill}"/>`
    : '';

  return {
    width: totalWidth,
    svg: `<g transform="translate(${x},${y})" fill="${fill}" ${extraAttrs}>${parts.join('')}${dotMarkup}</g>`,
  };
}

// ============================================================================
// 2. SHARED OPTICAL GRADIENTS & MICRO-GRAIN TEXTURE DEFS
// ============================================================================
function buildOpticalDefs(prefix, mode = 'light', includeGrain = true) {
  const isDark = mode === 'dark';

  const titaniumStops = isDark
    ? [
        ['0%', '#6D7A96'],
        ['28%', '#2D3548'],
        ['55%', '#161B26'],
        ['82%', '#3B455E'],
        ['100%', '#1E2433'],
      ]
    : [
        ['0%', '#4A5060'],
        ['28%', '#252830'],
        ['58%', '#15171C'],
        ['85%', '#363B47'],
        ['100%', '#1F2229'],
      ];

  const pedestalStops = isDark
    ? [
        ['0%', '#FFFFFF'],
        ['48%', '#DCE4F2'],
        ['100%', '#9AA8C2'],
      ]
    : [
        ['0%', '#2E323D'],
        ['50%', '#1A1D24'],
        ['100%', '#0E1015'],
      ];

  const wordStops = isDark
    ? [
        ['0%', '#FFFFFF'],
        ['55%', '#EDF2FA'],
        ['100%', '#B4C0D8'],
      ]
    : [
        ['0%', '#14161D'],
        ['52%', '#242833'],
        ['100%', '#101218'],
      ];

  const grainFilter = includeGrain
    ? `
    <filter id="${prefix}-grain" x="0%" y="0%" width="100%" height="100%" color-interpolation-filters="sRGB">
      <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="3" seed="16" stitchTiles="stitch" result="noise"/>
      <feColorMatrix type="saturate" values="0" in="noise" result="monoNoise"/>
      <feComponentTransfer in="monoNoise" result="faintNoise">
        <feFuncA type="linear" slope="${isDark ? '0.042' : '0.028'}"/>
      </feComponentTransfer>
      <feBlend mode="${isDark ? 'screen' : 'multiply'}" in="SourceGraphic" in2="faintNoise"/>
    </filter>
    <filter id="${prefix}-mark-shadow" x="-18%" y="-18%" width="136%" height="140%">
      <feDropShadow dx="0" dy="${isDark ? '6' : '4'}" stdDeviation="${isDark ? '8' : '5'}" flood-color="${isDark ? '#000000' : '#141824'}" flood-opacity="${isDark ? '0.55' : '0.14'}"/>
    </filter>`
    : '';

  return `
    <linearGradient id="${prefix}-titanium" x1="14%" y1="10%" x2="86%" y2="90%">
      ${titaniumStops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}
    </linearGradient>
    <linearGradient id="${prefix}-vermilion" x1="18%" y1="12%" x2="84%" y2="88%">
      <stop offset="0%" stop-color="#FF6647"/>
      <stop offset="42%" stop-color="#D9381E"/>
      <stop offset="100%" stop-color="#961B09"/>
    </linearGradient>
    <linearGradient id="${prefix}-gold" x1="15%" y1="10%" x2="85%" y2="90%">
      <stop offset="0%" stop-color="#FFE89E"/>
      <stop offset="48%" stop-color="#E09F1F"/>
      <stop offset="100%" stop-color="#A66D07"/>
    </linearGradient>
    <radialGradient id="${prefix}-sclera" cx="42%" cy="36%" r="65%" fx="38%" fy="32%">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="68%" stop-color="#FAF9F6"/>
      <stop offset="89%" stop-color="#ECEAE3"/>
      <stop offset="100%" stop-color="#D8D5CC"/>
    </radialGradient>
    <radialGradient id="${prefix}-pupil" cx="38%" cy="34%" r="68%">
      <stop offset="0%" stop-color="#273147"/>
      <stop offset="48%" stop-color="#0E121B"/>
      <stop offset="100%" stop-color="#040507"/>
    </radialGradient>
    <linearGradient id="${prefix}-sapphire-arc" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#9DD2FF" stop-opacity="0.62"/>
      <stop offset="55%" stop-color="#4250D5" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#4250D5" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${prefix}-pedestal" x1="15%" y1="0%" x2="85%" y2="100%">
      ${pedestalStops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}
    </linearGradient>
    <linearGradient id="${prefix}-word" x1="0%" y1="0%" x2="0%" y2="100%">
      ${wordStops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}
    </linearGradient>
    <radialGradient id="${prefix}-aura" cx="50%" cy="45%" r="52%">
      <stop offset="0%" stop-color="#D9381E" stop-opacity="${isDark ? '0.22' : '0.09'}"/>
      <stop offset="55%" stop-color="#4250D5" stop-opacity="${isDark ? '0.12' : '0.04'}"/>
      <stop offset="100%" stop-color="#4250D5" stop-opacity="0"/>
    </radialGradient>
    ${grainFilter}
  `;
}

// ============================================================================
// 3. SACRED-TECH CHAKADOLA EMBLEM GEOMETRY (128x128 Master Coordinate Grid)
//    All ticks & spears use positive-area <rect>/<path> polygons so objectBoundingBox
//    gradients render at all 8 cardinal/ordinal angles (0, 45..315 deg)!
// ============================================================================
function renderChakadolaMark({
  prefix,
  x = 0,
  y = 0,
  size = 128,
  detail = 'full', // 'full' | 'compact' | 'mono'
  withShadow = false,
  withAura = true,
}) {
  const scale = +(size / 128).toFixed(5);
  const cx = 64;
  const cy = detail === 'compact' ? 64 : 55;

  if (detail === 'mono') {
    const ticks = [0, 45, 90, 135, 180, 225, 270, 315]
      .map((deg) => {
        const isCard = deg % 90 === 0;
        const w = isCard ? 2.6 : 1.8;
        const h = isCard ? 5.2 : 4.0;
        const yTop = cy - 44.2;
        return `<rect x="${+(cx - w / 2).toFixed(2)}" y="${yTop.toFixed(2)}" width="${w}" height="${h}" rx="${+(w / 2).toFixed(2)}" fill="currentColor" transform="rotate(${deg} ${cx} ${cy})"/>`;
      })
      .join('');

    return `<g transform="translate(${x},${y}) scale(${scale})">
      <circle cx="${cx}" cy="${cy}" r="44.2" fill="none" stroke="currentColor" stroke-width="2.6"/>
      ${ticks}
      <circle cx="${cx}" cy="${cy}" r="35.2" fill="none" stroke="currentColor" stroke-width="4.4"/>
      <path fill="currentColor" fill-rule="evenodd" d="
        M ${cx} ${cy - 20.6} A 20.6 20.6 0 1 1 ${cx} ${cy + 20.6} A 20.6 20.6 0 1 1 ${cx} ${cy - 20.6} Z
        M ${cx - 2.35} ${cy - 7} H ${cx + 2.35} V ${cy - 2.35} H ${cx + 7} V ${cy + 2.35} H ${cx + 2.35} V ${cy + 7} H ${cx - 2.35} V ${cy + 2.35} H ${cx - 7} V ${cy - 2.35} H ${cx - 2.35} Z
      "/>
      <path fill="currentColor" d="M29.4 89.2 A 48.8 48.8 0 0 0 60.6 103.5 L 60.6 116.2 L 29.4 97.6 Z"/>
      <path fill="currentColor" d="M98.6 89.2 A 48.8 48.8 0 0 1 67.4 103.5 L 67.4 116.2 L 98.6 97.6 Z"/>
      <path fill="currentColor" d="M64 103.2 L65.7 106.8 L64 116.8 L62.3 106.8 Z"/>
    </g>`;
  }

  // 8 Ashta-Dhatu Nilachakra Subarna-Gold Bezel Indices (positive-area rotated capsules!)
  const nilachakraTicks = [0, 45, 90, 135, 180, 225, 270, 315]
    .map((deg) => {
      const isCardinal = deg % 90 === 0;
      const w = isCardinal ? 2.5 : 1.7;
      const h = isCardinal ? 5.2 : 4.2;
      const yTop = cy - 43.8;
      return `<rect x="${+(cx - w / 2).toFixed(2)}" y="${yTop.toFixed(2)}" width="${w}" height="${h}" rx="${+(w / 2).toFixed(2)}" fill="url(#${prefix}-gold)" transform="rotate(${deg} ${cx} ${cy})"/>`;
    })
    .join('');

  // Crown Konark/Nilachakra Diamond Finial at 12 o'clock (0 deg)
  const crownFinial = `<path d="M ${cx} ${cy - 47.2} L ${cx + 2.4} ${cy - 44.0} L ${cx} ${cy - 40.8} L ${cx - 2.4} ${cy - 44.0} Z" fill="url(#${prefix}-gold)"/>`;

  const crossArm = detail === 'compact' ? 2.6 : 2.35;
  const crossLen = detail === 'compact' ? 7.8 : 7.0;
  const crossPath = [
    `M ${cx - crossArm} ${cy - crossLen}`,
    `H ${cx + crossArm}`,
    `V ${cy - crossArm}`,
    `H ${cx + crossLen}`,
    `V ${cy + crossArm}`,
    `H ${cx + crossArm}`,
    `V ${cy + crossLen}`,
    `H ${cx - crossArm}`,
    `V ${cy + crossArm}`,
    `H ${cx - crossLen}`,
    `V ${cy - crossArm}`,
    `H ${cx - crossArm}`,
    'Z',
  ].join(' ');

  const pedestalMarkup =
    detail === 'compact'
      ? ''
      : `
      <!-- Palantir-Style 30deg Bada-Danda Highway & Jagannath Tilaka Pedestal -->
      <path d="M29.4 89.2 A 48.8 48.8 0 0 0 60.5 103.5 L 60.5 116.2 L 29.4 97.6 Z" fill="url(#${prefix}-pedestal)"/>
      <path d="M98.6 89.2 A 48.8 48.8 0 0 1 67.5 103.5 L 67.5 116.2 L 98.6 97.6 Z" fill="url(#${prefix}-pedestal)"/>
      <!-- Sacred Tilaka / Highway Centerline Golden Spear -->
      <path d="M64 103.0 L65.8 106.8 L64 117.0 L62.2 106.8 Z" fill="url(#${prefix}-gold)"/>`;

  const rOuter = detail === 'compact' ? 56 : 44.0;
  const rVerm = detail === 'compact' ? 49.5 : 38.8;
  const rSclera = detail === 'compact' ? 41.5 : 33.0;
  const rReticle = detail === 'compact' ? 35.5 : 28.2;
  const rPupil = detail === 'compact' ? 25.5 : 20.4;
  const rLensArc = detail === 'compact' ? 21.0 : 16.8;

  const shadowAttr = withShadow ? `filter="url(#${prefix}-mark-shadow)"` : '';
  const auraMarkup =
    withAura && detail !== 'compact'
      ? `<circle cx="${cx}" cy="${cy + 4}" r="58" fill="url(#${prefix}-aura)"/>`
      : '';

  return `<g transform="translate(${x},${y}) scale(${scale})">
    ${auraMarkup}
    <g ${shadowAttr}>
      <!-- 1. Grade-5 Anodized Titanium Bezel -->
      <circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="url(#${prefix}-titanium)"/>
      <circle cx="${cx}" cy="${cy}" r="${+(rOuter - 0.5).toFixed(2)}" fill="none" stroke="#FFFFFF" stroke-opacity="0.24" stroke-width="0.8"/>

      <!-- 2. Sacred Hingula Vermilion Chaka Ring & 8 Nilachakra Indices -->
      <circle cx="${cx}" cy="${cy}" r="${rVerm}" fill="url(#${prefix}-vermilion)"/>
      ${detail === 'compact' ? '' : nilachakraTicks + crownFinial}
      <circle cx="${cx}" cy="${cy}" r="${+(rSclera + 0.6).toFixed(2)}" fill="none" stroke="#FFE494" stroke-opacity="0.45" stroke-width="0.75"/>

      <!-- 3. Eyelid-Less Shankha Ceramic Sclera Disc -->
      <circle cx="${cx}" cy="${cy}" r="${rSclera}" fill="url(#${prefix}-sclera)" stroke="#14171F" stroke-width="${detail === 'compact' ? 2.2 : 1.4}"/>
      ${
        detail === 'compact'
          ? ''
          : `<!-- 60-Minute Golden-Hour Precision Reticle -->
      <circle cx="${cx}" cy="${cy}" r="${rReticle}" fill="none" stroke="#1F2430" stroke-opacity="0.16" stroke-width="1.3" stroke-dasharray="1.15 4.76"/>`
      }

      <!-- 4. Nilamadhaba Sapphire-Obsidian Pupil -->
      <circle cx="${cx}" cy="${cy}" r="${rPupil}" fill="url(#${prefix}-pupil)"/>
      <path d="M ${+(cx - rLensArc * 0.82).toFixed(2)} ${+(cy - rLensArc * 0.57).toFixed(2)} A ${rLensArc} ${rLensArc} 0 0 1 ${+(cx + rLensArc * 0.57).toFixed(2)} ${+(cy - rLensArc * 0.82).toFixed(2)}" fill="none" stroke="url(#${prefix}-sapphire-arc)" stroke-width="${detail === 'compact' ? 2.8 : 2.1}" stroke-linecap="round"/>
      <path d="M ${+(cx - rLensArc * 0.45).toFixed(2)} ${+(cy + rLensArc * 0.89).toFixed(2)} A ${rLensArc} ${rLensArc} 0 0 0 ${+(cx + rLensArc * 0.89).toFixed(2)} ${+(cy + rLensArc * 0.45).toFixed(2)}" fill="none" stroke="#D9381E" stroke-opacity="0.34" stroke-width="1.4" stroke-linecap="round"/>

      <!-- 5. Golden-Hour Trauma Cross Optical Aperture & Focal Glint -->
      <path d="${crossPath}" fill="#FCFCFC"/>
      <circle cx="${+(cx + rPupil * 0.46).toFixed(2)}" cy="${+(cy - rPupil * 0.46).toFixed(2)}" r="${detail === 'compact' ? 3.4 : 2.6}" fill="url(#${prefix}-gold)"/>
      <circle cx="${+(cx + rPupil * 0.46 - 0.5).toFixed(2)}" cy="${+(cy - rPupil * 0.46 - 0.5).toFixed(2)}" r="${detail === 'compact' ? 1.2 : 0.9}" fill="#FFFFFF"/>

      ${pedestalMarkup}
    </g>
  </g>`;
}

// ============================================================================
// 4. FULL HORIZONTAL SOVEREIGN LOCKUP BUILDER (1280 x 360)
// ============================================================================
function buildMasterLockupSvg(mode, { withCard = true } = {}) {
  const W = 1280;
  const H = 360;

  if (mode === 'mono') {
    const odia = renderOdiaVector({ x: 302, y: 80, height: 26, fill: 'currentColor' });
    const divX = +(302 + odia.width + 18).toFixed(1);
    const wm = renderWordmark({
      x: 302,
      y: 132,
      capHeight: 88,
      fill: 'currentColor',
      oDotFill: 'currentColor',
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" color="#14161D" role="img" aria-label="CHAKADOLA (ଚକାଡୋଳା) - Odisha Golden-Hour Trauma OS">
  ${renderChakadolaMark({ prefix: 'mono', x: 56, y: 72, size: 216, detail: 'mono', withShadow: false, withAura: false })}
  ${odia.svg}
  <line x1="${divX}" y1="81" x2="${divX}" y2="107" stroke="currentColor" stroke-width="1.5" stroke-opacity="0.45"/>
  <text x="${+(divX + 18).toFixed(1)}" y="99" font-family="'Segoe UI Variable Display', 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif" font-size="14" font-weight="600" letter-spacing="2.2" fill="currentColor" fill-opacity="0.78">SHREE JAGANNATH'S UNBLINKING EYE  ·  ODISHA, INDIA</text>
  ${wm.svg}
  <line x1="302" y1="244" x2="1208" y2="244" stroke="currentColor" stroke-width="1.2" stroke-opacity="0.24"/>
  <text x="302" y="274" font-family="'Segoe UI Variable Text', 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif" font-size="18.5" font-weight="600" fill="currentColor" fill-opacity="0.85">Autonomous Highway Crash AI   ·   CoERS TPL Trauma Routing   ·   Golden-Hour Cashless Care</text>
</svg>\n`;
  }

  if (mode === 'adaptive' || mode === 'transparent') {
    const odia = renderOdiaVector({ x: 302, y: 80, height: 26, fill: 'var(--chk-odia, #C83219)' });
    const divX = +(302 + odia.width + 18).toFixed(1);
    const wm = renderWordmark({
      x: 302,
      y: 132,
      capHeight: 88,
      fill: 'var(--chk-ink, #151821)',
      oDotFill: 'url(#adp-vermilion)',
    });
    const showCard = mode === 'adaptive';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="CHAKADOLA (ଚକାଡୋଳା) - Unblinking Golden-Hour Trauma OS of Odisha">
  <defs>
    <style>
      :root {
        --chk-bg: #FCFCFC;
        --chk-border: #E6E6E6;
        --chk-ink: #151821;
        --chk-sub: #3D4352;
        --chk-muted: #5C6475;
        --chk-odia: #C83219;
        --chk-rule: rgba(21, 24, 33, 0.14);
      }
      @media (prefers-color-scheme: dark) {
        :root {
          --chk-bg: #0B0D12;
          --chk-border: #232B3D;
          --chk-ink: #F5F7FA;
          --chk-sub: #C8D1E0;
          --chk-muted: #8E99AD;
          --chk-odia: #F5B53F;
          --chk-rule: rgba(245, 247, 250, 0.16);
        }
      }
    </style>
    ${buildOpticalDefs('adp', 'dark', false)}
    <linearGradient id="adp-pedestal-uni" x1="15%" y1="0%" x2="85%" y2="100%">
      <stop offset="0%" stop-color="var(--chk-ink, #151821)"/>
      <stop offset="100%" stop-color="var(--chk-sub, #3D4352)"/>
    </linearGradient>
  </defs>
  ${showCard ? `<rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="28" fill="var(--chk-bg)" stroke="var(--chk-border)" stroke-width="2"/>` : ''}
  ${renderChakadolaMark({ prefix: 'adp', x: 56, y: 72, size: 216, detail: 'full', withShadow: false, withAura: true }).replaceAll('url(#adp-pedestal)', 'url(#adp-pedestal-uni)')}

  <!-- Authentic Vector Odia Crown -->
  ${odia.svg}
  <line x1="${divX}" y1="81" x2="${divX}" y2="107" stroke="var(--chk-rule)" stroke-width="1.5"/>
  <text x="${+(divX + 18).toFixed(1)}" y="99" font-family="'Segoe UI Variable Display', 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif" font-size="14" font-weight="600" letter-spacing="2.3" fill="var(--chk-muted)">LORD JAGANNATH'S UNBLINKING EYE  ·  ODISHA, INDIA</text>

  <!-- Bespoke Palantir-Precision Foundry Wordmark -->
  ${wm.svg}

  <!-- Architectural Hairline & Clear 3-Pillar Project Motive -->
  <line x1="302" y1="244" x2="1208" y2="244" stroke="var(--chk-rule)" stroke-width="1.25"/>
  <g transform="translate(302, 260)" font-family="'Segoe UI Variable Text', 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif" font-size="17.5" font-weight="600" fill="var(--chk-sub)">
    <circle cx="7" cy="9" r="4.5" fill="#D9381E"/>
    <text x="20" y="15">Autonomous Crash AI</text>
    <circle cx="232" cy="9" r="4.5" fill="#4250D5"/>
    <text x="245" y="15">CoERS TPL Trauma Routing</text>
    <circle cx="514" cy="9" r="4.5" fill="#0F766E"/>
    <text x="527" y="15">Golden-Hour PM-RAHAT Cashless Care</text>
  </g>
</svg>\n`;
  }

  const isDark = mode === 'dark';
  const prefix = isDark ? 'dk' : 'lt';
  const bg = isDark ? '#0B0D12' : '#FCFCFC';
  const border = isDark ? '#222A3A' : '#E6E6E6';
  const odiaColor = isDark ? `url(#${prefix}-gold)` : '#C83219';
  const eyebrowColor = isDark ? '#94A0B8' : '#596070';
  const motiveColor = isDark ? '#D5DCE8' : '#2D323E';
  const ruleColor = isDark ? 'rgba(245,247,250,0.14)' : 'rgba(21,24,33,0.12)';
  const p2Dot = isDark ? '#7C88FF' : '#4250D5';
  const p3Dot = isDark ? '#2DD4BF' : '#0F766E';

  const odia = renderOdiaVector({ x: 302, y: 80, height: 26, fill: odiaColor });
  const divX = +(302 + odia.width + 18).toFixed(1);
  const wm = renderWordmark({
    x: 302,
    y: 132,
    capHeight: 88,
    fill: `url(#${prefix}-word)`,
    oDotFill: `url(#${prefix}-vermilion)`,
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="CHAKADOLA (ଚକାଡୋଳା) - Unblinking Golden-Hour Trauma OS of Odisha">
  <defs>
    ${buildOpticalDefs(prefix, mode, true)}
    <radialGradient id="${prefix}-canvas-atmo" cx="22%" cy="0%" r="78%">
      <stop offset="0%" stop-color="${isDark ? '#4250D5' : '#C2E2FD'}" stop-opacity="${isDark ? '0.18' : '0.38'}"/>
      <stop offset="48%" stop-color="${isDark ? '#D9381E' : '#FDE4D8'}" stop-opacity="${isDark ? '0.07' : '0.16'}"/>
      <stop offset="100%" stop-color="${bg}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${prefix}-top-sheen" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#D9381E" stop-opacity="0"/>
      <stop offset="18%" stop-color="#D9381E" stop-opacity="${isDark ? '0.75' : '0.55'}"/>
      <stop offset="50%" stop-color="#E09F1F" stop-opacity="${isDark ? '0.85' : '0.65'}"/>
      <stop offset="82%" stop-color="#4250D5" stop-opacity="${isDark ? '0.75' : '0.55'}"/>
      <stop offset="100%" stop-color="#4250D5" stop-opacity="0"/>
    </linearGradient>
  </defs>

  <!-- Studio Surface + Puri Dawn / Gemini Sky Atmosphere + Anodized Micro-Grain Texture -->
  ${
    withCard
      ? `<g filter="url(#${prefix}-grain)">
    <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="28" fill="${bg}"/>
    <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="28" fill="url(#${prefix}-canvas-atmo)"/>
  </g>
  <rect x="2" y="2" width="${W - 4}" height="${H - 4}" rx="28" fill="none" stroke="${border}" stroke-width="2"/>
  <rect x="140" y="1.5" width="${W - 280}" height="2" fill="url(#${prefix}-top-sheen)"/>`
      : ''
  }

  <!-- Sacred-Tech Chakadola Mark -->
  ${renderChakadolaMark({ prefix, x: 54, y: 72, size: 216, detail: 'full', withShadow: true, withAura: true })}

  <!-- Authentic Vector Odia & Geographic Origin Crown -->
  ${odia.svg}
  <line x1="${divX}" y1="81" x2="${divX}" y2="107" stroke="${ruleColor}" stroke-width="1.5"/>
  <text x="${+(divX + 18).toFixed(1)}" y="99" font-family="'Segoe UI Variable Display', 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif" font-size="14" font-weight="600" letter-spacing="2.3" fill="${eyebrowColor}">LORD JAGANNATH'S UNBLINKING EYE  ·  ODISHA, INDIA</text>

  <!-- Monumental Bespoke Wordmark -->
  ${wm.svg}

  <!-- Architectural Hairline & Clear 3-Pillar Project Motive -->
  <line x1="302" y1="244" x2="1208" y2="244" stroke="${ruleColor}" stroke-width="1.25"/>
  <g transform="translate(302, 260)" font-family="'Segoe UI Variable Text', 'Plus Jakarta Sans', 'Segoe UI', Arial, sans-serif" font-size="17.5" font-weight="600" fill="${motiveColor}">
    <circle cx="7" cy="9" r="4.5" fill="#D9381E"/>
    <text x="20" y="15">Autonomous Crash AI</text>
    <circle cx="232" cy="9" r="4.5" fill="${p2Dot}"/>
    <text x="245" y="15">CoERS TPL Trauma Routing</text>
    <circle cx="514" cy="9" r="4.5" fill="${p3Dot}"/>
    <text x="527" y="15">Golden-Hour PM-RAHAT Cashless Care</text>
  </g>
</svg>\n`;
}

// ============================================================================
// 5. STANDALONE MARK, APP ICONS, OPEN GRAPH & PRESENTATION BOARD
// ============================================================================
function buildStandaloneMarkSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img" aria-label="CHAKADOLA sacred-tech emblem">
  <defs>${buildOpticalDefs('mk', 'dark', false)}</defs>
  ${renderChakadolaMark({ prefix: 'mk', x: 16, y: 16, size: 480, detail: 'full', withShadow: true, withAura: true })}
</svg>\n`;
}

function buildAppIconSvg(size, { maskable = false, darkBg = false } = {}) {
  const mode = darkBg ? 'dark' : 'light';
  const prefix = `ico${size}${maskable ? 'm' : ''}`;
  const bg = darkBg ? '#0B0D12' : '#FCFCFC';
  const border = darkBg ? '#262E40' : '#E6E6E6';
  const compact = size <= 64;
  const pad = maskable ? size * 0.14 : compact ? size * 0.04 : size * 0.08;
  const markSize = size - pad * 2;
  const rx = maskable ? 0 : +(size * 0.225).toFixed(2);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>${buildOpticalDefs(prefix, mode, false)}</defs>
  <rect width="${size}" height="${size}" ${rx ? `rx="${rx}"` : ''} fill="${bg}"/>
  ${!maskable && !compact ? `<rect x="1" y="1" width="${size - 2}" height="${size - 2}" rx="${rx}" fill="none" stroke="${border}" stroke-width="${Math.max(1, size * 0.008)}"/>` : ''}
  ${renderChakadolaMark({
    prefix,
    x: +pad.toFixed(2),
    y: +pad.toFixed(2),
    size: +markSize.toFixed(2),
    detail: compact ? 'compact' : 'full',
    withShadow: false,
    withAura: darkBg && !compact,
  })}
</svg>`;
}

function buildOgCardSvg() {
  const odia = renderOdiaVector({ x: 364, y: 170, height: 29, fill: 'url(#og-gold)' });
  const divX = +(364 + odia.width + 18).toFixed(1);
  const wm = renderWordmark({
    x: 364,
    y: 226,
    capHeight: 88,
    fill: 'url(#og-word)',
    oDotFill: 'url(#og-vermilion)',
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    ${buildOpticalDefs('og', 'dark', true)}
    <radialGradient id="og-atmo" cx="25%" cy="15%" r="80%">
      <stop offset="0%" stop-color="#4250D5" stop-opacity="0.24"/>
      <stop offset="45%" stop-color="#D9381E" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="#0B0D12" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <g filter="url(#og-grain)">
    <rect width="1200" height="630" fill="#0B0D12"/>
    <rect width="1200" height="630" fill="url(#og-atmo)"/>
  </g>
  <rect x="24" y="24" width="1152" height="582" rx="28" fill="none" stroke="#222A3A" stroke-width="1.5"/>
  <rect x="0" y="0" width="1200" height="6" fill="url(#og-vermilion)"/>

  ${renderChakadolaMark({ prefix: 'og', x: 64, y: 162, size: 268, detail: 'full', withShadow: true, withAura: true })}

  ${odia.svg}
  <line x1="${divX}" y1="171" x2="${divX}" y2="201" stroke="rgba(245,247,250,0.18)" stroke-width="1.5"/>
  <text x="${+(divX + 18).toFixed(1)}" y="191" font-family="'Segoe UI Variable Display', 'Segoe UI', Arial, sans-serif" font-size="14.5" font-weight="600" letter-spacing="2.3" fill="#94A0B8">SHREE JAGANNATH'S UNBLINKING EYE · ODISHA</text>

  ${wm.svg}

  <line x1="364" y1="344" x2="1128" y2="344" stroke="rgba(245,247,250,0.14)" stroke-width="1.5"/>
  <text x="364" y="386" font-family="'Segoe UI Variable Text', 'Segoe UI', Arial, sans-serif" font-size="23" font-weight="600" fill="#EDF2FA">Golden-Hour Highway Trauma &amp; Cashless Care OS</text>
  <text x="364" y="424" font-family="'Segoe UI Variable Text', 'Segoe UI', Arial, sans-serif" font-size="16" font-weight="400" fill="#9AA6BC">RTSP + AIS-140 Crash AI  ·  CoERS TPL + e-RaktKosh Routing  ·  &lt;5m PM-RAHAT  ·  Zero-PII Rah-Veer</text>

  <g transform="translate(364, 466)" font-family="'Segoe UI Variable Text', 'Segoe UI', Arial, sans-serif" font-size="14" font-weight="600">
    <rect x="0" y="0" width="246" height="38" rx="19" fill="#161C2A" stroke="#2B354D"/>
    <circle cx="20" cy="19" r="4.5" fill="#D9381E"/>
    <text x="34" y="24" fill="#E2E8F4">IITM CoERS Hackathon 2027</text>

    <rect x="262" y="0" width="214" height="38" rx="19" fill="#161C2A" stroke="#2B354D"/>
    <circle cx="282" cy="19" r="4.5" fill="#2DD4BF"/>
    <text x="296" y="24" fill="#E2E8F4">Theme 03 · NH-16 Pilot</text>
  </g>
</svg>`;
}

function buildBrandSheetSvg() {
  const odiaLight = renderOdiaVector({ x: 340, y: 150, height: 28, fill: '#C83219' });
  const divLightX = +(340 + odiaLight.width + 18).toFixed(1);
  const wmLight = renderWordmark({
    x: 340,
    y: 205,
    capHeight: 92,
    fill: 'url(#bsl-word)',
    oDotFill: 'url(#bsl-vermilion)',
  });

  const odiaDark = renderOdiaVector({ x: 340, y: 670, height: 28, fill: 'url(#bsd-gold)' });
  const divDarkX = +(340 + odiaDark.width + 18).toFixed(1);
  const wmDark = renderWordmark({
    x: 340,
    y: 725,
    capHeight: 92,
    fill: 'url(#bsd-word)',
    oDotFill: 'url(#bsd-vermilion)',
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1040" width="1600" height="1040">
  <defs>
    ${buildOpticalDefs('bsl', 'light', true)}
    ${buildOpticalDefs('bsd', 'dark', true)}
    <radialGradient id="bsl-glow" cx="25%" cy="10%" r="75%">
      <stop offset="0%" stop-color="#C2E2FD" stop-opacity="0.42"/>
      <stop offset="50%" stop-color="#FDE4D8" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="#FCFCFC" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="bsd-glow" cx="25%" cy="15%" r="75%">
      <stop offset="0%" stop-color="#4250D5" stop-opacity="0.24"/>
      <stop offset="50%" stop-color="#D9381E" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="#0B0D12" stop-opacity="0"/>
    </radialGradient>
  </defs>

  <!-- TOP PANEL: DAY CIVIC MODE (#FCFCFC) -->
  <g filter="url(#bsl-grain)">
    <rect x="0" y="0" width="1600" height="520" fill="#FCFCFC"/>
    <rect x="0" y="0" width="1600" height="520" fill="url(#bsl-glow)"/>
  </g>
  <rect x="44" y="36" width="234" height="32" rx="16" fill="#F0F0F0" stroke="#E0E0E0"/>
  <circle cx="64" cy="52" r="4.5" fill="#D9381E"/>
  <text x="78" y="57" font-family="'Segoe UI Variable Text', 'Segoe UI', Arial, sans-serif" font-size="13" font-weight="600" fill="#2A2C33">Day Civic Mode · #FCFCFC</text>

  ${renderChakadolaMark({ prefix: 'bsl', x: 72, y: 138, size: 236, detail: 'full', withShadow: true, withAura: true })}
  ${odiaLight.svg}
  <line x1="${divLightX}" y1="151" x2="${divLightX}" y2="179" stroke="rgba(21,24,33,0.15)" stroke-width="1.5"/>
  <text x="${+(divLightX + 18).toFixed(1)}" y="171" font-family="'Segoe UI Variable Display', 'Segoe UI', Arial, sans-serif" font-size="14.5" font-weight="600" letter-spacing="2.5" fill="#596070">LORD JAGANNATH'S UNBLINKING EYE  ·  ODISHA, INDIA</text>
  ${wmLight.svg}
  <line x1="340" y1="324" x2="1270" y2="324" stroke="rgba(21,24,33,0.12)" stroke-width="1.4"/>
  <g transform="translate(340, 344)" font-family="'Segoe UI Variable Text', 'Segoe UI', Arial, sans-serif" font-size="18.5" font-weight="600" fill="#2A2E3A">
    <circle cx="8" cy="10" r="5" fill="#D9381E"/>
    <text x="22" y="16">Autonomous Crash AI</text>
    <circle cx="250" cy="10" r="5" fill="#4250D5"/>
    <text x="264" y="16">CoERS TPL Trauma Routing</text>
    <circle cx="554" cy="10" r="5" fill="#0F766E"/>
    <text x="568" y="16">Golden-Hour PM-RAHAT Cashless Care</text>
  </g>

  <!-- Right-side Sacred Semiotics Callout Card (Day) -->
  <g transform="translate(1320, 128)" font-family="'Segoe UI Variable Text', 'Segoe UI', Arial, sans-serif">
    <rect x="0" y="0" width="236" height="264" rx="18" fill="#FFFFFF" stroke="#E6E6E6"/>
    <text x="20" y="34" font-size="13" font-weight="700" fill="#1F1F1F">Sacred-Tech Semiotics</text>
    <line x1="20" y1="48" x2="216" y2="48" stroke="#F0F0F0"/>
    <circle cx="28" cy="74" r="5" fill="#E09F1F"/>
    <text x="42" y="78" font-size="12.5" font-weight="600" fill="#2A2C33">8 Nilachakra Ticks</text>
    <text x="42" y="95" font-size="11.5" fill="#666666">Puri temple wheel &amp; 24x7 watch</text>

    <circle cx="28" cy="124" r="5" fill="#D9381E"/>
    <text x="42" y="128" font-size="12.5" font-weight="600" fill="#2A2C33">Hingula Chaka Ring</text>
    <text x="42" y="145" font-size="11.5" fill="#666666">Eyelid-less eye · 60m lifeline</text>

    <circle cx="28" cy="174" r="5" fill="#0F1115"/>
    <text x="42" y="178" font-size="12.5" font-weight="600" fill="#2A2C33">Trauma Cross Pupil</text>
    <text x="42" y="195" font-size="11.5" fill="#666666">Zero-hallucination ATLS rescue</text>

    <circle cx="28" cy="224" r="5" fill="#4250D5"/>
    <text x="42" y="228" font-size="12.5" font-weight="600" fill="#2A2C33">Bada-Danda Pedestal</text>
    <text x="42" y="245" font-size="11.5" fill="#666666">NH-16 corridor &amp; sacred Tilaka</text>
  </g>

  <!-- DIVIDER -->
  <line x1="0" y1="520" x2="1600" y2="520" stroke="#262E40" stroke-width="2"/>

  <!-- BOTTOM PANEL: NIGHT COMMAND MODE (#0B0D12) -->
  <g filter="url(#bsd-grain)">
    <rect x="0" y="520" width="1600" height="520" fill="#0B0D12"/>
    <rect x="0" y="520" width="1600" height="520" fill="url(#bsd-glow)"/>
  </g>
  <rect x="44" y="556" width="268" height="32" rx="16" fill="#151A26" stroke="#262E40"/>
  <circle cx="64" cy="572" r="4.5" fill="#9DD2FF"/>
  <text x="78" y="577" font-family="'Segoe UI Variable Text', 'Segoe UI', Arial, sans-serif" font-size="13" font-weight="600" fill="#E6ECF8">Night Command Mode · #0B0D12</text>

  ${renderChakadolaMark({ prefix: 'bsd', x: 72, y: 658, size: 236, detail: 'full', withShadow: true, withAura: true })}
  ${odiaDark.svg}
  <line x1="${divDarkX}" y1="671" x2="${divDarkX}" y2="699" stroke="rgba(245,247,250,0.18)" stroke-width="1.5"/>
  <text x="${+(divDarkX + 18).toFixed(1)}" y="691" font-family="'Segoe UI Variable Display', 'Segoe UI', Arial, sans-serif" font-size="14.5" font-weight="600" letter-spacing="2.5" fill="#94A0B8">LORD JAGANNATH'S UNBLINKING EYE  ·  ODISHA, INDIA</text>
  ${wmDark.svg}
  <line x1="340" y1="844" x2="1270" y2="844" stroke="rgba(245,247,250,0.14)" stroke-width="1.4"/>
  <g transform="translate(340, 864)" font-family="'Segoe UI Variable Text', 'Segoe UI', Arial, sans-serif" font-size="18.5" font-weight="600" fill="#D5DCE8">
    <circle cx="8" cy="10" r="5" fill="#EF4444"/>
    <text x="22" y="16">Autonomous Crash AI</text>
    <circle cx="250" cy="10" r="5" fill="#7C88FF"/>
    <text x="264" y="16">CoERS TPL Trauma Routing</text>
    <circle cx="554" cy="10" r="5" fill="#2DD4BF"/>
    <text x="568" y="16">Golden-Hour PM-RAHAT Cashless Care</text>
  </g>

  <!-- Right-side Scale & Stencil Proof Card (Night) -->
  <g transform="translate(1320, 648)" font-family="'Segoe UI Variable Text', 'Segoe UI', Arial, sans-serif">
    <rect x="0" y="0" width="236" height="264" rx="18" fill="#121620" stroke="#262E40"/>
    <text x="20" y="34" font-size="13" font-weight="700" fill="#F5F7FA">App Icon &amp; BSA Seal</text>
    <line x1="20" y1="48" x2="216" y2="48" stroke="#1E2536"/>
    <rect x="24" y="68" width="82" height="82" rx="19" fill="#FCFCFC" stroke="#262E40"/>
    ${renderChakadolaMark({ prefix: 'bsl', x: 30, y: 74, size: 70, detail: 'full', withShadow: false, withAura: false })}
    <text x="65" y="168" font-size="11" fill="#8A94A6" text-anchor="middle">iOS / Day</text>

    <rect x="130" y="68" width="82" height="82" rx="19" fill="#181D2A" stroke="#262E40"/>
    <g color="#F5F7FA">
      ${renderChakadolaMark({ prefix: 'mono', x: 136, y: 74, size: 70, detail: 'mono', withShadow: false, withAura: false })}
    </g>
    <text x="171" y="168" font-size="11" fill="#8A94A6" text-anchor="middle">Mono Seal</text>

    <line x1="20" y1="186" x2="216" y2="186" stroke="#1E2536"/>
    <text x="20" y="208" font-size="11.5" fill="#94A0B8">Optical Sizes (48 · 32 · 16px)</text>
    ${renderChakadolaMark({ prefix: 'bsd', x: 24, y: 216, size: 40, detail: 'compact', withShadow: false, withAura: false })}
    ${renderChakadolaMark({ prefix: 'bsd', x: 84, y: 222, size: 28, detail: 'compact', withShadow: false, withAura: false })}
    ${renderChakadolaMark({ prefix: 'bsd', x: 132, y: 228, size: 16, detail: 'compact', withShadow: false, withAura: false })}
  </g>
</svg>\n`;
}

// ============================================================================
// 6. RASTERIZATION & MULTI-RESOLUTION ICO BUILDER
// ============================================================================
const renderPng = (svg, width) =>
  new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { loadSystemFonts: true, defaultFontFamily: 'Segoe UI' },
  })
    .render()
    .asPng();

function buildIco(entries) {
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

const svgLight = buildMasterLockupSvg('light');
const svgDark = buildMasterLockupSvg('dark');
const svgAdaptive = buildMasterLockupSvg('adaptive');
const svgTransparent = buildMasterLockupSvg('transparent');
const svgMono = buildMasterLockupSvg('mono');
const svgMark = buildStandaloneMarkSvg();
const svgSheet = buildBrandSheetSvg();

writeFileSync(join(BRAND_DIR, 'chakadola-logo-light.svg'), svgLight);
writeFileSync(join(BRAND_DIR, 'chakadola-logo-dark.svg'), svgDark);
writeFileSync(join(BRAND_DIR, 'chakadola-logo-adaptive.svg'), svgAdaptive);
writeFileSync(join(BRAND_DIR, 'chakadola-logo-transparent.svg'), svgTransparent);
writeFileSync(join(BRAND_DIR, 'chakadola-monochrome.svg'), svgMono);
writeFileSync(join(BRAND_DIR, 'chakadola-mark.svg'), svgMark);

writeFileSync(join(BRAND_PNG, 'chakadola-logo-light-2400w.png'), renderPng(svgLight, 2400));
writeFileSync(join(BRAND_PNG, 'chakadola-logo-dark-2400w.png'), renderPng(svgDark, 2400));
writeFileSync(
  join(BRAND_PNG, 'chakadola-logo-on-light-transparent-2400w.png'),
  renderPng(buildMasterLockupSvg('light', { withCard: false }), 2400),
);
writeFileSync(
  join(BRAND_PNG, 'chakadola-logo-on-dark-transparent-2400w.png'),
  renderPng(buildMasterLockupSvg('dark', { withCard: false }), 2400),
);
writeFileSync(join(BRAND_PNG, 'chakadola-mark-1024.png'), renderPng(svgMark, 1024));
writeFileSync(join(BRAND_PNG, 'chakadola-brand-sheet-2400w.png'), renderPng(svgSheet, 2400));

const faviconSvg = buildAppIconSvg(64, { maskable: false, darkBg: false });
const faviconIco = buildIco(
  [16, 32, 48].map((s) => ({
    size: s,
    data: renderPng(buildAppIconSvg(s, { maskable: false, darkBg: false }), s),
  })),
);
const pwa192 = renderPng(buildAppIconSvg(192, { maskable: false, darkBg: false }), 192);
const pwa512 = renderPng(buildAppIconSvg(512, { maskable: false, darkBg: false }), 512);
const maskable512 = renderPng(buildAppIconSvg(512, { maskable: true, darkBg: true }), 512);
const appleTouch = renderPng(buildAppIconSvg(180, { maskable: true, darkBg: false }), 180);
const ogPng = renderPng(buildOgCardSvg(), 1200);

for (const pub of [PWA_PUB, WEB_PUB]) {
  writeFileSync(join(pub, 'favicon.svg'), faviconSvg);
  writeFileSync(join(pub, 'favicon.ico'), faviconIco);
  writeFileSync(join(pub, 'apple-touch-icon.png'), appleTouch);
  writeFileSync(join(pub, 'og-image.png'), ogPng);
}
writeFileSync(join(PWA_PUB, 'pwa-192x192.png'), pwa192);
writeFileSync(join(PWA_PUB, 'pwa-512x512.png'), pwa512);
writeFileSync(join(PWA_PUB, 'maskable-512x512.png'), maskable512);

writeFileSync(join(WEB_BRAND, 'chakadola-logo-light.svg'), svgLight);
writeFileSync(join(WEB_BRAND, 'chakadola-logo-dark.svg'), svgDark);
writeFileSync(join(WEB_BRAND, 'chakadola-logo-adaptive.svg'), svgAdaptive);
writeFileSync(join(WEB_BRAND, 'chakadola-mark.svg'), svgMark);

console.log('[brand] Generated CHAKADOLA sovereign SVG & PNG brand suite (v2 polished):');
console.log('  - Master SVGs & 2400w PNGs ->', BRAND_DIR);
console.log('  - PWA Icons & OG           ->', PWA_PUB);
console.log('  - Web Console Brand Assets ->', WEB_PUB);
