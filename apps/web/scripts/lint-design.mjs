#!/usr/bin/env node
// DESIGN.md guard across apps/web/src & apps/rakshak-pwa/src: fails on raw hex colours (outside comments
// and URL fragment hashes), `transition: all` / `transition-all`, purple/blue `linear-gradient(`, emoji
// glyphs, uppercase-eyebrow utilities, and hover movement (`hover:translate-*` / `hover:scale-*`).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "../../..");
const scanRoots = [
  path.join(repoRoot, "apps", "web", "src"),
  path.join(repoRoot, "apps", "rakshak-pwa", "src"),
].filter((d) => existsSync(d));
const exts = new Set([".ts", ".tsx", ".css", ".js", ".jsx", ".mjs"]);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : exts.has(path.extname(p)) ? [p] : [];
  });
}

/** Blank out comments while keeping line numbers; JSX-apostrophe safe (`India's` won't flip quote state). */
function stripComments(src) {
  let out = "";
  let i = 0;
  let quote = null;
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (quote) {
      out += c;
      if (c === "\\") {
        out += n ?? "";
        i += 2;
        continue;
      }
      if (c === quote || (quote !== "`" && c === "\n")) quote = null;
      i++;
      continue;
    }
    if (c === "'" && /[a-zA-Z]/.test(src[i - 1] ?? "") && /[a-zA-Z]/.test(n ?? "")) {
      out += c;
      i++;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      quote = c;
      out += c;
      i++;
      continue;
    }
    if (c === "/" && n === "*") {
      const end = src.indexOf("*/", i + 2);
      const chunk = src.slice(i, end === -1 ? src.length : end + 2);
      out += chunk.replace(/[^\n]/g, " ");
      i += chunk.length;
      continue;
    }
    if (c === "/" && n === "/" && src[i - 1] !== ":") {
      const end = src.indexOf("\n", i);
      const len = (end === -1 ? src.length : end) - i;
      out += " ".repeat(len);
      i += len;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

const FORBIDDEN_GRADIENT_COLOR = /\b(purple|violet|indigo|blue|cyan|magenta)\b/i;
const FORBIDDEN_TW_GRADIENT = /\bbg-linear-to-[a-z]+\b/i;
const FORBIDDEN_TW_STOP = /\b(?:from|via|to)-(?:purple|violet|indigo|blue|cyan|fuchsia)-/i;

/** O(N) paren-depth scan for `linear-gradient(...)` (handles nested `rgba()` / `var()` with zero backtracking). */
function hasForbiddenLinearGradient(line) {
  if (FORBIDDEN_TW_GRADIENT.test(line) && FORBIDDEN_TW_STOP.test(line)) return true;
  const lower = line.toLowerCase();
  let searchFrom = 0;
  while (searchFrom < lower.length) {
    const idx = lower.indexOf("linear-gradient(", searchFrom);
    if (idx === -1) return false;
    let depth = 1;
    let j = idx + "linear-gradient(".length;
    while (j < line.length && depth > 0) {
      const ch = line[j];
      if (ch === "(") depth += 1;
      else if (ch === ")") depth -= 1;
      j += 1;
    }
    const body = line.slice(idx + "linear-gradient(".length, j);
    if (FORBIDDEN_GRADIENT_COLOR.test(body)) return true;
    searchFrom = j;
  }
  return false;
}

const rules = [
  {
    name: "raw hex colour (use tokens.css variables)",
    test: (line) => /(?<![\w&/])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b(?![\w-])/.test(line),
  },
  {
    name: "transition: all",
    test: (line) =>
      /transition\s*:\s*all\b|\btransition-all\b|transitionProperty\s*:\s*["']all["']/.test(line),
  },
  {
    name: "purple/blue linear-gradient",
    test: hasForbiddenLinearGradient,
  },
  {
    name: "emoji used as UI glyph (use lucide icons)",
    test: (line) => /\p{Extended_Pictographic}/u.test(line),
  },
  {
    name: "uppercase eyebrow (sentence case only)",
    test: (line) => /\buppercase\b|text-transform\s*:\s*uppercase/.test(line),
  },
  {
    name: "hover element movement (use calm tonal/ink highlight, 0px hover shift)",
    test: (line) => /\b(?:group-)?hover:-?translate-[xy]-|\b(?:group-)?hover:scale-/.test(line),
  },
];

const failures = [];
for (const root of scanRoots) {
  for (const file of walk(root)) {
    const lines = stripComments(readFileSync(file, "utf8")).split("\n");
    lines.forEach((line, idx) => {
      for (const r of rules) {
        if (r.test(line)) {
          failures.push(
            `${path.relative(process.cwd(), file)}:${idx + 1}  ${r.name}\n    ${line.trim().slice(0, 140)}`,
          );
        }
      }
    });
  }
}

if (failures.length) {
  console.error(`lint-design: ${failures.length} violation(s)\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("lint-design: OK (no raw hex, no transition-all, no purple/blue gradients, no emoji glyphs)");
