#!/usr/bin/env node
// DESIGN.md guard for apps/web/src: fails on raw hex colours (outside comments), `transition: all` /
// `transition-all`, purple/blue `linear-gradient(`, emoji glyphs and uppercase-eyebrow utilities.
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "src");
const exts = new Set([".ts", ".tsx", ".css", ".js", ".jsx", ".mjs"]);

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = path.join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : exts.has(path.extname(p)) ? [p] : [];
  });
}

/** Blank out comments while keeping line numbers (strings containing `//` like URLs are preserved). */
function stripComments(src) {
  let out = "";
  let i = 0;
  let quote = null;
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (quote) {
      out += c;
      if (c === "\\") { out += n ?? ""; i += 2; continue; }
      if (c === quote) quote = null;
      i++;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { quote = c; out += c; i++; continue; }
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

const rules = [
  { name: "raw hex colour (use tokens.css variables)", re: /(?<![\w&])#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b(?![\w-])/ },
  { name: "transition: all", re: /transition\s*:\s*all\b|\btransition-all\b|transitionProperty\s*:\s*["']all["']/ },
  { name: "purple/blue linear-gradient", re: /linear-gradient\([^)]*(purple|violet|indigo|blue|cyan|magenta)/i },
  { name: "emoji used as UI glyph (use lucide icons)", re: /\p{Extended_Pictographic}/u },
  { name: "uppercase eyebrow (sentence case only)", re: /\buppercase\b|text-transform\s*:\s*uppercase/ },
  { name: "hover element movement (use calm tonal/ink highlight, 0px hover shift)", re: /\b(?:group-)?hover:-?translate-[xy]-|\b(?:group-)?hover:scale-/ },
];

const failures = [];
for (const file of walk(root)) {
  const lines = stripComments(readFileSync(file, "utf8")).split("\n");
  lines.forEach((line, idx) => {
    for (const r of rules) {
      if (r.re.test(line)) failures.push(`${path.relative(process.cwd(), file)}:${idx + 1}  ${r.name}\n    ${line.trim().slice(0, 140)}`);
    }
  });
}

if (failures.length) {
  console.error(`lint-design: ${failures.length} violation(s)\n${failures.join("\n")}`);
  process.exit(1);
}
console.log("lint-design: OK (no raw hex, no transition-all, no purple/blue gradients, no emoji glyphs)");
