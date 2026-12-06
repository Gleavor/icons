// Gleavor Icons site: toolbar, inline details, copy and download.
// Fonts are served from this site (no Google Fonts request), as on the studio home page: Manrope for headings, Geist
// for the rest. Vite puts them in the page's stylesheet.
import "@fontsource/geist/latin-400.css";
import "@fontsource/geist/latin-500.css";
import "@fontsource/manrope/latin-500.css";
import { ui } from "./ui-icons.js";
import { t } from "./strings.js";
import { track, startAnalytics } from "./analytics.js";

// Ads: use ONE network. Carbon only allows its own ads on the page.
const ADS = {
  adsense: { client: "", slot: "" },     // e.g. "ca-pub-1234567890123456", "1234567890"
  carbon: { serve: "", placement: "" },  // from Carbon once approved
};
// The install snippets and the React and Web tabs point at npm. Keep this false until both packages are published.
const NPM_LIVE = false;
const CDN = "https://cdn.jsdelivr.net/npm/@gleavor/icons";
const WEIGHTS = ["thin", "light", "regular", "bold", "fill", "duotone"];
const DEFAULTS = { weight: "regular", size: 32, color: null, q: "" };
const BG = { light: "#ffffff", dark: "#0d1118" };
const IN_FRAME = (() => { try { return window.self !== window.top; } catch { return true; } })();
startAnalytics({ inFrame: IN_FRAME });
const REDUCED = matchMedia("(prefers-reduced-motion: reduce)").matches;
// The Portuguese page lives one folder down (/icons/pt-br/) and sets data-root="../" so it reads the same data files.
const ROOT = document.documentElement.dataset.root || "";

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const store = {
  get(k) { try { return sessionStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* storage unavailable */ } },
};

const state = { ...DEFAULTS, sel: null, view: "gleavor", tab: (NPM_LIVE && store.get("tab")) || "tags", showAll: false };
const cache = {};
let catalog = [];

// ---- hero shader (WebGPU); skipped for reduced motion or without WebGPU. Loaded when the browser is idle after the
// page, so the icons come first; until it draws, the static gradient and the CSS grain show ----
const shaderEl = $("#shader");
if (shaderEl && "gpu" in navigator && !REDUCED) {
  const start = () => import("./hero-shader.js").then((m) => m.watchShader(shaderEl)).catch(() => {});
  const idle = () => ("requestIdleCallback" in window ? requestIdleCallback(start, { timeout: 2500 }) : setTimeout(start, 1200));
  if (document.readyState === "complete") idle(); else addEventListener("load", idle, { once: true });
}

// ---- data ----
function load(file) {
  if (!cache[file]) cache[file] = fetch(`${ROOT}data/${file}.json`).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });
  return cache[file];
}
async function optional(file) { try { return await load(file); } catch { return null; } }

// Only <path d opacity> elements from the data files are ever put in the page.
function paths(body) {
  return (body || "").match(/<path[^>]*>/g)?.map((p) => {
    const d = p.match(/\sd="([^"]*)"/)?.[1] || "";
    const o = p.match(/\sopacity="([^"]*)"/)?.[1];
    return `<path d="${esc(d)}"${o ? ` opacity="${esc(o)}"` : ""}/>`;
  }).join("") || "";
}
const svg = (body, cls = "") => `<svg viewBox="0 0 256 256" aria-hidden="true"${cls ? ` class="${cls}"` : ""}>${paths(body)}</svg>`;
const fullSvg = (body, size, color) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 256 256" fill="${color || "currentColor"}">${paths(body)}</svg>`;
// Raw files keep their own elements (strokes, lines, rects); they are only copied or downloaded, never rendered.
const rawSvg = (body, size, color) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 256 256">${color ? body.replaceAll("currentColor", color) : body}</svg>`;

// ---- colour contrast (WCAG 2) ----
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const baseScheme = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
const inkFor = (scheme) => (scheme === "dark" ? "#f2f4f8" : "#141414");

// Icons are graphical objects: they need 3:1 against the background (WCAG 1.4.11).
// If the chosen colour fails on the current page colour, the page switches scheme.
function applySurface() {
  const root = document.documentElement;
  const base = baseScheme();
  let scheme = base;
  if (state.color && ratio(state.color, BG[base]) < 3) scheme = base === "light" ? "dark" : "light";
  if (scheme === base) delete root.dataset.surface; else root.dataset.surface = scheme;
  const shown = state.color || inkFor(scheme);
  const tool = $("#colorTool");
  tool.style.background = shown;
  // The hex label is text on the swatch: 4.5:1 (WCAG 1.4.3), black or white, whichever is higher.
  tool.style.color = ratio(shown, "#ffffff") >= ratio(shown, "#000000") ? "#ffffff" : "#000000";
  $("#hex").textContent = shown.toUpperCase();
  $("#color").value = shown;
}

// ---- toolbar ----
const grid = $("#grid");
function applySettings({ rerender = false } = {}) {
  $("#weight").value = state.weight;
  $("#size").value = state.size;
  $("#sizeOut").textContent = `${state.size}px`;
  grid.style.setProperty("--s", `${state.size}px`);
  if (state.color) grid.style.setProperty("--c", state.color); else grid.style.removeProperty("--c");
  $("#q").value = state.q;
  $("#clear").hidden = !state.q;
  applySurface();
  if (rerender) render(); else fillDetail();
}
$("#weight").addEventListener("change", (e) => { state.weight = e.target.value; applySettings({ rerender: true }); });
let qTimer, searchTimer;
$("#q").addEventListener("input", (e) => {
  $("#clear").hidden = !e.target.value;
  clearTimeout(qTimer);
  qTimer = setTimeout(() => { state.q = e.target.value.trim().toLowerCase(); state.showAll = false; render(); }, 80);
  // One event per search, once typing stops for a second: the number of results, never the words typed.
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => { if (state.q) track("icon_search_performed", { result_count: matches().length }); }, 1000);
});
$("#clear").addEventListener("click", () => { state.q = ""; applySettings({ rerender: true }); $("#q").focus(); });
$("#size").addEventListener("input", (e) => { state.size = +e.target.value; applySettings(); });
$("#color").addEventListener("input", (e) => { state.color = e.target.value; applySettings(); });
$("#reset").addEventListener("click", () => { Object.assign(state, DEFAULTS, { showAll: false }); applySettings({ rerender: true }); });
$("#random").addEventListener("click", () => {
  const others = WEIGHTS.filter((w) => w !== state.weight);
  state.weight = others[Math.floor(Math.random() * others.length)];
  state.size = 16 + Math.floor(Math.random() * 21) * 4;
  state.color = "#" + Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, "0");
  applySettings({ rerender: true });
});
$("#link").addEventListener("click", (e) => copy(shareUrl(), e.currentTarget, ui.link, "share_link_copied"));
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => applySurface());
$("#more").addEventListener("click", () => { state.showAll = true; render(); });

function shareUrl() {
  const p = new URLSearchParams();
  if (state.weight !== DEFAULTS.weight) p.set("weight", state.weight);
  if (state.size !== DEFAULTS.size) p.set("size", state.size);
  if (state.color) p.set("color", state.color.slice(1));
  if (state.q) p.set("q", state.q);
  const qs = p.toString();
  return `${location.origin}${location.pathname}${qs ? "?" + qs : ""}${state.sel ? "#i-" + state.sel : ""}`;
}
function readUrl() {
  const p = new URLSearchParams(location.search);
  if (WEIGHTS.includes(p.get("weight"))) state.weight = p.get("weight");
  const s = +p.get("size");
  if (s >= 16 && s <= 96) state.size = Math.round(s / 4) * 4;
  if (/^[0-9a-f]{6}$/i.test(p.get("color") || "")) state.color = "#" + p.get("color").toLowerCase();
  if (p.get("q")) state.q = p.get("q").toLowerCase().slice(0, 60);
}

// ---- copy feedback: the button shows a check for two seconds ----
async function copy(text, btn, restoreIcon = ui.copy, event, props) {
  let ok = true;
  try { await navigator.clipboard.writeText(text); } catch { ok = false; }
  if (ok && event) track(event, props);
  flash(btn, ok, restoreIcon);
}
function flash(btn, ok, restoreIcon) {
  const icon = btn.querySelector(".gi");
  if (icon) icon.outerHTML = ok ? ui.check : restoreIcon;
  btn.classList.toggle("done", ok);
  if (!ok) btn.title = t.copyBlocked;
  setTimeout(() => {
    const i = btn.querySelector(".gi");
    if (i) i.outerHTML = restoreIcon;
    btn.classList.remove("done");
  }, 2000);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-copy]");
  if (b) copy(b.dataset.copy, b);
});

// ---- grid ----
function matches() {
  if (!state.q) return catalog;
  const terms = state.q.split(/\s+/);
  return catalog.filter((e) => terms.every((t) => e.n.includes(t) || e.t.some((x) => x.includes(t)) || e.c.some((x) => x.includes(t))));
}
async function render() {
  const data = await load(state.weight);
  const list = matches();
  const shown = list.slice(0, state.showAll || state.q ? list.length : 240);
  grid.innerHTML = shown.map((e) => `<button class="cell" type="button" data-n="${esc(e.n)}" aria-expanded="${e.n === state.sel}" title="${esc(e.n)}">${svg(data[e.n])}<em>${esc(e.n)}</em></button>`).join("");
  panel = null;
  $("#count").textContent = state.q ? t.results(list.length) : t.icons(catalog.length);
  $("#more").hidden = shown.length >= list.length;
  $("#more").textContent = t.showAll(list.length);
  $("#empty").hidden = list.length > 0;
  if (!list.length) $("#empty").textContent = t.noMatch(state.q);
  if (state.sel && shown.some((e) => e.n === state.sel)) openDetail(state.sel, false);
}
grid.addEventListener("click", (e) => {
  const b = e.target.closest(".cell");
  if (!b) return;
  if (b.dataset.n === state.sel) closeDetail();
  else { openDetail(b.dataset.n); track("icon_detail_opened", { icon_name: b.dataset.n, weight: state.weight }); }
});

// ---- details, opened under the row of the clicked icon ----
let panel = null;
const columns = () => getComputedStyle(grid).gridTemplateColumns.split(" ").length;
function closeDetail() {
  panel?.remove(); panel = null;
  grid.querySelector('[aria-expanded="true"]')?.setAttribute("aria-expanded", "false");
  state.sel = null;
  history.replaceState(null, "", location.pathname + location.search);
}
async function openDetail(name, scroll = true) {
  const cells = [...grid.querySelectorAll(".cell")];
  const idx = cells.findIndex((c) => c.dataset.n === name);
  if (idx < 0) return;
  state.sel = name;
  cells.forEach((c) => c.setAttribute("aria-expanded", String(c.dataset.n === name)));
  panel?.remove();
  panel = $("#detailTpl").content.firstElementChild.cloneNode(true);
  const cols = columns();
  cells[Math.min(cells.length - 1, Math.ceil((idx + 1) / cols) * cols - 1)].after(panel);
  history.replaceState(null, "", "#i-" + name);
  if (IN_FRAME) for (const b of panel.querySelectorAll(".dl")) b.hidden = true; // downloads are blocked in embedded previews
  if (!NPM_LIVE) for (const t of panel.querySelectorAll('[data-tab="react"], [data-tab="web"]')) t.hidden = true;
  panel.addEventListener("click", onPanelClick);
  await fillDetail();
  mountAd($(".ad", panel));
  if (scroll) panel.scrollIntoView({ block: "nearest", behavior: REDUCED ? "auto" : "smooth" });
}
function current() { return catalog.find((x) => x.n === state.sel); }
function fileName(e) { return state.weight === "regular" ? e.n : `${e.n}-${state.weight}`; }
function snippet(e, tab) {
  const color = state.color ? ` color="${state.color}"` : "";
  const weight = state.weight === "regular" ? "" : ` weight="${state.weight}"`;
  if (tab === "react") return `import { ${e.p} } from "@gleavor/icons-react";\n\n<${e.p} size={${state.size}}${color}${weight} />`;
  if (tab === "web") return `<img src="${CDN}/assets/${state.weight}/${fileName(e)}.svg" width="${state.size}" height="${state.size}" alt="${e.p.replace(/([a-z])([A-Z])/g, "$1 $2")}">`;
  return "";
}
async function fillDetail() {
  const e = current();
  if (!e || !panel) return;
  const data = await load(state.weight);
  const orig = state.view === "gleavor" ? null : await optional(`original-${state.weight}`);
  const stage = $(".stage", panel);
  stage.dataset.view = state.view;
  if (state.color) stage.style.setProperty("--c", state.color); else stage.style.removeProperty("--c");
  stage.innerHTML = svg(data[e.n], "sharp") + (orig ? svg(orig[e.n], "orig") : "");
  for (const b of panel.querySelectorAll(".views button")) b.setAttribute("aria-pressed", String(b.dataset.view === state.view));
  $(".dName", panel).textContent = e.n;
  $(".dFile", panel).textContent = `${state.weight[0].toUpperCase() + state.weight.slice(1)}, ${state.size}px`;
  const tags = [...new Set([...e.t, ...e.c, ...e.n.split("-")])];
  $('[data-pane="tags"]', panel).innerHTML = tags.map((t) => `<button type="button" data-tag="${esc(t)}">${esc(t)}</button>`).join("");
  $('[data-pane="react"] code', panel).textContent = snippet(e, "react");
  $('[data-pane="web"] code', panel).textContent = snippet(e, "web");
  for (const t of panel.querySelectorAll("[data-tab]")) t.setAttribute("aria-selected", String(t.dataset.tab === state.tab));
  for (const p of panel.querySelectorAll("[data-pane]")) p.hidden = p.dataset.pane !== state.tab;
  $(".copy", panel).hidden = state.tab === "tags";
}
async function onPanelClick(ev) {
  const b = ev.target.closest("button");
  if (!b || !panel) return;
  const e = current();
  if (b.classList.contains("close")) return closeDetail();
  if (b.dataset.view) { state.view = b.dataset.view; return fillDetail(); }
  if (b.dataset.tab) { state.tab = b.dataset.tab; store.set("tab", state.tab); return fillDetail(); }
  if (b.dataset.tag) { state.q = b.dataset.tag; state.showAll = false; applySettings({ rerender: true }); return; }
  const act = b.dataset.act;
  if (!act || !e) return;
  const data = await load(state.weight);
  const file = fileName(e);
  if (act === "more") {
    const open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", String(open));
    b.querySelector(".gi").outerHTML = open ? ui.less : ui.more;
    for (const x of panel.querySelectorAll(".extra")) x.hidden = !open || (IN_FRAME && x.classList.contains("dl"));
    return;
  }
  const copied = { icon_name: e.n, format: act.replace("copy-", ""), weight: state.weight };
  if (act === "copy-svg") return copy(fullSvg(data[e.n], state.size, state.color), b, ui.copy, "icon_copied", copied);
  if (act === "copy-snippet") return copy(snippet(e, state.tab), b, ui.copy, "icon_copied", { ...copied, format: state.tab });
  if (act === "copy-data") return copy(`data:image/svg+xml;base64,${btoa(fullSvg(data[e.n], state.size, state.color))}`, b, ui.copy, "icon_copied", copied);
  const downloaded = (format) => track("icon_downloaded", { icon_name: e.n, format, weight: state.weight });
  if (act === "dl-svg") { download(new Blob([fullSvg(data[e.n], state.size, state.color)], { type: "image/svg+xml" }), `${file}.svg`); downloaded("svg"); return flash(b, true, ui.download); }
  if (act === "dl-png") { png(fullSvg(data[e.n], Math.max(state.size, 256), state.color || inkFor("light")), Math.max(state.size, 256), `${file}.png`); downloaded("png"); return flash(b, true, ui.download); }
  if (act === "copy-raw" || act === "dl-raw") {
    const raw = await optional(`raw-${state.weight}`);
    const text = raw?.[e.n] ? rawSvg(raw[e.n], state.size, state.color) : fullSvg(data[e.n], state.size, state.color);
    if (act === "copy-raw") return copy(text, b, ui.copy, "icon_copied", copied);
    download(new Blob([text], { type: "image/svg+xml" }), `${file}.svg`);
    downloaded("raw_svg");
    return flash(b, true, ui.download);
  }
}
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && panel) closeDetail(); });
let lastCols = 0;
const gridObserver = new ResizeObserver(() => {
  const c = columns();
  if (c !== lastCols) { lastCols = c; if (state.sel && panel) openDetail(state.sel, false); }
});
gridObserver.observe(grid);

function download(blob, name) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function png(text, size, name) {
  const img = new Image();
  img.onload = () => {
    const c = document.createElement("canvas"); c.width = c.height = size;
    c.getContext("2d").drawImage(img, 0, 0, size, size);
    c.toBlob((b) => b && download(b, name));
  };
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(text);
}

// ---- ads: one network at a time ----
let adsenseLoaded = false;
function mountAd(slot) {
  if (!slot) return;
  if (ADS.carbon.serve) {
    slot.hidden = false;
    const s = document.createElement("script");
    s.async = true; s.id = "_carbonads_js";
    s.src = `https://cdn.carbonads.com/carbon.js?serve=${encodeURIComponent(ADS.carbon.serve)}&placement=${encodeURIComponent(ADS.carbon.placement)}`;
    slot.appendChild(s);
  } else if (ADS.adsense.client && ADS.adsense.slot) {
    slot.hidden = false;
    if (!adsenseLoaded) {
      const s = document.createElement("script");
      s.async = true; s.crossOrigin = "anonymous";
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(ADS.adsense.client)}`;
      document.head.appendChild(s);
      adsenseLoaded = true;
    }
    slot.innerHTML = `<ins class="adsbygoogle" style="display:block" data-ad-client="${esc(ADS.adsense.client)}" data-ad-slot="${esc(ADS.adsense.slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins>`;
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  } else if (IN_FRAME) {
    slot.hidden = false;
    slot.innerHTML = `<div class="ph">${esc(t.adSpace)}</div>`;
  }
}

// ---- install snippets ----
const SNIPPETS = [
  "npm i @gleavor/icons-react",
  "npm i @phosphor-icons/react@npm:@gleavor/icons-react",
  'import { House } from "@gleavor/icons-react";\n\n<House size={32} weight="bold" />',
  "npm i @gleavor/icons\n\n# @gleavor/icons/bold/house-bold.svg",
].map((code, i) => [t.snippets[i], code]);
if (!NPM_LIVE) {
  $("#installNote").textContent = t.npmSoon;
  $("#codes").hidden = true;
} else $("#codes").innerHTML = SNIPPETS.map(([title, c]) => `<div class="snip"><span>${esc(title)}</span><pre><code>${esc(c)}</code></pre><button class="icon-btn" type="button" data-copy="${esc(c)}" title="${esc(t.copy)}" aria-label="${esc(`${t.copy}: ${title}`)}">${ui.copy}</button></div>`).join("");

// ---- start ----
(async () => {
  readUrl();
  applySettings();
  try {
    const [cat] = await Promise.all([load("catalog"), load(state.weight)]);
    catalog = cat;
    const h = location.hash.startsWith("#i-") ? decodeURIComponent(location.hash.slice(3)) : "";
    if (h && catalog.some((e) => e.n === h)) { state.sel = h; state.showAll = true; }
    await render();
    if (h && panel) panel.scrollIntoView({ block: "center" });
  } catch {
    $("#count").textContent = t.failed;
    $("#empty").hidden = false;
    $("#empty").textContent = t.failedText;
  }
})();
