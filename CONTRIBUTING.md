# Contributing to Gleavor Icons

Thanks for helping. Issues and pull requests are welcome: a corner that came out wrong, an icon whose shape
differs from Phosphor's, a bug on the site.

## What stays the same

- Same icon names, weights and component props as Phosphor. Real curves stay round; only corners, caps and dots
  become sharp.
- Phosphor's credit (Helena Zhang and Tobias Fried, MIT) stays in the README, the site and both packages.
- The icons are open source under the MIT license; `LICENSE` keeps Phosphor's original copyright notice.

## Layout

| Path | What it is |
|---|---|
| `packages/core` | `@gleavor/icons`: SVG assets (`assets/<weight>/`), raw editable SVGs (`raw/`), catalog in `src/icons.ts` |
| `packages/react` | `@gleavor/icons-react`: generated React components |
| `tools/` | Python pipeline: `sharpen.py`, `sharpen_raw.py`, `qa.py`, `bbox_check.py`, `review.py`, `svgo.config.cjs` |
| `site/` | The website at gleavor.com/icons: Vite and vanilla JS, served by a Cloudflare Worker |

## Commands

```bash
# Site (inside site/)
npm run dev        # local dev server (English page only)
npm run build      # writes site/public/data/*.json and builds into site/dist/icons/ (both languages)

# Packages
cd packages/core  && pnpm install && pnpm build
cd packages/react && pnpm install && pnpm assemble && pnpm build && pnpm test
```

Regenerating the icons from Phosphor's source is in the README ("How the icons are made"). After any change to
`tools/sharpen*.py`, run the raster check (`python tools/qa.py <phosphor_dir> <sharp_dir> <out.json>`) and
`tools/bbox_check.py`, and say in the pull request which icons changed.

## Deploy and release

- The site deploys through Cloudflare Workers Builds to the Worker `gleavor-icons` (root `site`, build
  `npm run build`, deploy `npx wrangler deploy`). `main` is live.
- Every other branch gets its own Preview on workers.dev (keep the `previews` block in `site/wrangler.jsonc`).
  Check a site change on its Preview, at `/icons/` and `/icons/pt-br/`, before it goes to `main`.
- `site/wrangler.jsonc` routes only `gleavor.com/icons*` here; the rest of the domain is served elsewhere.
  `site/worker.js` only redirects `/icons` to `/icons/` and returns the 404 for the rest.
- The site loads icons as one JSON file per weight, not one file per icon: the Workers free plan allows 20,000
  static files per deployed version.
- Pushing a tag `v*` publishes both packages to npm (`.github/workflows/publish.yml`) through npm trusted
  publishing, with no token. `NPM_LIVE` at the top of `site/src/main.js` stays `false` until both packages are on
  npm; while it is false, the site hides the install snippets and the React and Web tabs.

## The site

- **Two languages.** English at `/icons/`, Brazilian Portuguese at `/icons/pt-br/`. `index.html` is the English
  source; the build writes the Portuguese page from it (plugin `pt-br-page` in `vite.config.js`), swapping each pair
  in `i18n/pt-br.mjs`. The build fails when an English string in that list is no longer in the page, so a text change
  in `index.html` updates `i18n/pt-br.mjs` in the same commit. Text the script writes is in `src/strings.js`. Icon
  names, tags, weight names and code snippets stay in English in both languages: they are the API.
- **Language redirect.** A browser that asks for Portuguese first is sent once from `/icons/` to `/icons/pt-br/`;
  the language switch is remembered (`localStorage` "gleavor-lang") and always wins. Crawlers are not redirected;
  both pages link each other with `hreflang` and both are in `public/sitemap.xml`.
- **Look.** The same identity as the Gleavor studio site: the logo drawn as outlines (no logo font loaded), Manrope
  Medium for headings and Geist for text served from `@fontsource` (no Google Fonts request), the colour and text
  tokens at the top of `index.html`, bold interface icons, and the moving gradient with grain under a navy scrim.
  The page follows the system theme and flips scheme when the chosen icon colour lacks 3:1 contrast
  (`applySurface` in `src/main.js`).
- **Hero.** `src/hero-shader.js` runs the shader in `src/shaders/` on a small WebGPU loop: at most 30 frames a second,
  drawn at 0.6 pixels per CSS pixel, the grain inside the canvas, only while on screen. Never put a CSS layer with
  `mix-blend-mode` over the moving canvas: the browser re-blends it every frame. The hero text is centred on an
  elliptical scrim so white text keeps 4.5:1 when the lightest blue passes; check both pages with axe, light and dark,
  desktop and phone, after a look change.
- **Analytics.** `src/analytics.js`: PostHog, cookieless (no banner), no autocapture, no session recording, loaded
  when the page is idle and never inside a frame. Events besides `$pageview`: `icon_search_performed` (result count
  only, once typing stops), `icon_detail_opened`, `icon_copied` and `icon_downloaded` (icon name, format, weight),
  `share_link_copied`. Never send what the visitor typed, the copied code or the share link.
- **Ads.** Ids go in the `ADS` block at the top of `src/main.js` (Carbon first, AdSense as fallback). Before turning
  on AdSense for visitors in the EEA, UK or Switzerland, a Google-certified consent tool must be live.
- **Support link.** Buy Me a Coffee (`buymeacoffee.com/gleavor`).

## Before opening a pull request

Run the build for what you touched (`npm run build` in `site/`, or the package build) and say the result. Keep one
change per pull request.
