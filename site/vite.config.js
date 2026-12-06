import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { PAIRS } from "./i18n/pt-br.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.join(here, "../packages/core/assets");

// The site's own interface icons come from the Gleavor set itself, in the bold weight, as on the studio home page.
// In index.html, <i data-gi="name"></i> or <i data-gi="name:fill"></i>
// is replaced at build time by the inline SVG of that icon.
export function gleavorIcon(name, weight = "bold", cls = "gi") {
  const file = weight === "regular" ? `${name}.svg` : `${name}-${weight}.svg`;
  const svg = fs.readFileSync(path.join(ASSETS, weight, file), "utf8");
  const body = svg.match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1];
  return `<svg class="${cls}" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true" focusable="false">${body}</svg>`;
}

function gleavorIcons() {
  return {
    name: "gleavor-icons-inline",
    transformIndexHtml(html) {
      return html.replace(/<i data-gi="([a-z0-9-]+)(?::([a-z]+))?"><\/i>/g, (_, name, weight) => gleavorIcon(name, weight || "bold"));
    },
  };
}

// Preloads the two fonts the first screen needs (Manrope for the title, Geist for the text), as the home page does.
function preloadFonts() {
  return {
    name: "preload-fonts",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler(html, ctx) {
        const fonts = Object.keys(ctx.bundle || {}).filter((f) => /\/(manrope-latin-500|geist-latin-400)-normal-[^/]+\.woff2$/.test(f));
        return fonts.map((f) => ({ tag: "link", attrs: { rel: "preload", href: `./${f}`, as: "font", type: "font/woff2", crossorigin: true }, injectTo: "head" }));
      },
    },
  };
}

// After the build, writes dist/icons/pt-br/index.html: the English page with every pair in i18n/pt-br.mjs
// swapped, assets read from one folder up, and without the language redirect (that page is the target).
function ptBrPage() {
  return {
    name: "pt-br-page",
    apply: "build",
    closeBundle() {
      const out = path.join(here, "dist/icons");
      let html = fs.readFileSync(path.join(out, "index.html"), "utf8");
      for (const [en, pt] of PAIRS) {
        if (!html.includes(en)) throw new Error(`pt-br-page: "${en.slice(0, 80)}" is not in the built page; update i18n/pt-br.mjs`);
        html = html.replaceAll(en, pt);
      }
      const redirect = /<script>\s*\/\/ Visitors whose browser asks for Portuguese[\s\S]*?<\/script>\n?/;
      if (!redirect.test(html)) throw new Error("pt-br-page: the language redirect script was not found");
      html = html.replace(redirect, "").replaceAll('="./assets/', '="../assets/');
      fs.mkdirSync(path.join(out, "pt-br"), { recursive: true });
      fs.writeFileSync(path.join(out, "pt-br/index.html"), html);
    },
  };
}

// The site is served at gleavor.com/icons/, so the build goes to dist/icons
// (Cloudflare serves the dist folder; see wrangler.jsonc).
export default defineConfig({
  base: "./",
  plugins: [gleavorIcons(), preloadFonts(), ptBrPage()],
  build: { outDir: "dist/icons", emptyOutDir: true, assetsInlineLimit: 0 },
  server: { fs: { allow: [".."] } },
});
