// Builds the JSON the site loads: one file per weight with every icon's
// SVG body, the raw (editable stroke) versions, Phosphor's originals for
// the compare view, and a small catalog for search.
//
//   node site/build-data.mjs
//
// Phosphor's originals come from the @phosphor-icons/core dev dependency
// of the site, or from PHOSPHOR_ASSETS if set.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const core = path.join(root, "packages/core");
const out = path.join(here, "public/data");
const WEIGHTS = ["regular", "thin", "light", "bold", "fill", "duotone"];

fs.mkdirSync(out, { recursive: true });

function body(svg) {
  const m = svg.match(/<svg[^>]*>([\s\S]*)<\/svg>/);
  return m ? m[1].replace(/<rect width="256" height="256" fill="none"\/>/, "").trim() : "";
}

function readWeight(dir, weight) {
  const map = {};
  for (const file of fs.readdirSync(path.join(dir, weight))) {
    if (!file.endsWith(".svg")) continue;
    let name = file.slice(0, -4);
    if (weight !== "regular" && name.endsWith(`-${weight}`)) name = name.slice(0, -weight.length - 1);
    map[name] = body(fs.readFileSync(path.join(dir, weight, file), "utf8"));
  }
  return map;
}

// --- catalog from packages/core/src (names, tags, categories) -------------
const typesSrc = fs.readFileSync(path.join(core, "src/types.ts"), "utf8");
const catEnum = {};
const enumBlock = typesSrc.match(/export enum IconCategory \{([\s\S]*?)\}/)[1];
for (const m of enumBlock.matchAll(/(\w+)\s*=\s*"([^"]+)"/g)) catEnum[m[1]] = m[2];

const iconsSrc = fs.readFileSync(path.join(core, "src/icons.ts"), "utf8");
const catalog = [];
const entryRe = /\{\s*name: "([^"]+)",\s*pascal_name: "([^"]+)",([\s\S]*?)\n  \},/g;
for (const m of iconsSrc.matchAll(entryRe)) {
  const rest = m[3];
  const cats = (rest.match(/categories: \[([^\]]*)\]/)?.[1] || "")
    .split(",")
    .map((s) => catEnum[s.trim().replace("IconCategory.", "")])
    .filter(Boolean);
  const tags = [...(rest.match(/tags: \[([\s\S]*?)\]/)?.[1] || "").matchAll(/"([^"]+)"/g)]
    .map((t) => t[1])
    .filter((t) => !t.startsWith("*"));
  catalog.push({ n: m[1], p: m[2], c: cats, t: tags });
}

const sharp = {};
for (const w of WEIGHTS) {
  sharp[w] = readWeight(path.join(core, "assets"), w);
  fs.writeFileSync(path.join(out, `${w}.json`), JSON.stringify(sharp[w]));
}
const known = new Set(Object.keys(sharp.regular));
const finalCatalog = catalog.filter((e) => known.has(e.n));
fs.writeFileSync(path.join(out, "catalog.json"), JSON.stringify(finalCatalog));

for (const w of WEIGHTS) {
  const dir = path.join(core, "raw", w);
  if (!fs.existsSync(dir)) continue;
  const raw = {};
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith(".svg")) continue;
    let name = file.slice(0, -4);
    if (w !== "regular" && name.endsWith(`-${w}`)) name = name.slice(0, -w.length - 1);
    const m = fs.readFileSync(path.join(dir, file), "utf8").match(/<svg[^>]*>([\s\S]*)<\/svg>/);
    raw[name] = m ? m[1].trim() : "";
  }
  fs.writeFileSync(path.join(out, `raw-${w}.json`), JSON.stringify(raw));
}

const phos = process.env.PHOSPHOR_ASSETS || path.join(here, "node_modules/@phosphor-icons/core/assets");
if (fs.existsSync(phos)) {
  for (const w of WEIGHTS) {
    fs.writeFileSync(path.join(out, `original-${w}.json`), JSON.stringify(readWeight(phos, w)));
  }
}

console.log(`catalog: ${finalCatalog.length} icons, weights: ${WEIGHTS.join(", ")}, originals: ${fs.existsSync(phos) ? "yes" : "no"}`);
