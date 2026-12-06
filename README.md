# Gleavor Icons

**1,512 icons × 6 weights with sharp corners.** Gleavor Icons is a sharp-cornered take on
[Phosphor Icons](https://phosphoricons.com): square caps, miter joins and square dots
instead of rounded ones. Same names, same weights, same React API.

| | Phosphor | Gleavor Icons |
|---|---|---|
| Line ends | round | square |
| Joins and corners | rounded | miter (very acute angles are cut flat) |
| Dots | round | square |
| Real curves (circles, arcs, organic shapes) | round | kept round |

## Packages

| Package | What it is |
|---|---|
| [`@gleavor/icons`](packages/core) | SVG assets for all 6 weights plus the searchable catalog (names, tags, categories) |
| [`@gleavor/icons-react`](packages/react) | React components with the same API as `@phosphor-icons/react` |

```bash
npm i @gleavor/icons-react
```

```jsx
import { House, Gear } from "@gleavor/icons-react";

<House size={32} weight="bold" />
```

### Already using Phosphor? Swap in one line

Every component name and prop matches `@phosphor-icons/react`, so you can alias the package and
keep your imports untouched:

```bash
npm i @phosphor-icons/react@npm:@gleavor/icons-react
```

## How the icons are made

Phosphor ships each icon as a filled outline (the stroke is already expanded), so there is no
`stroke-linejoin` to flip. [`tools/sharpen.py`](tools/sharpen.py) works on the outline itself:

* small arcs that round a corner become a miter corner where their tangents meet;
* half-circle arcs with the radius of half the stroke (round caps) become square caps that reach
  just as far;
* small solid dots become squares;
* arcs that are one edge of a curved stroke (they have a partner arc one stroke-width away on the
  same centre), full circles and bigger curves stay round;
* very acute miters are cut flat so they do not turn into long spikes.

Two checks run on every icon: a raster comparison against the original
([`tools/qa.py`](tools/qa.py)) and a bounding-box check ([`tools/bbox_check.py`](tools/bbox_check.py)).

To regenerate the assets from Phosphor's source:

```bash
pip install svgpathtools svgelements numpy pillow
for w in thin light regular bold fill duotone; do
  python tools/sharpen.py path/to/phosphor-core/assets/$w packages/core/assets/$w $w
done
npx svgo@3.3.2 --config tools/svgo.config.cjs -rf packages/core/assets   # tidy path data
cd packages/react && pnpm install && pnpm assemble && pnpm build          # regenerate components
```

The site lives in [`site/`](site): Vite and vanilla JS, with the hero shader from the Gleavor
Figma file on a small WebGPU loop. `npm run build` inside `site/` writes the icon data and
builds into `site/dist/icons/`. It is deployed to the Cloudflare Worker `gleavor-icons` at
[gleavor.com/icons](https://gleavor.com/icons) by Workers Builds (see `site/wrangler.jsonc`):
root directory `site`, build command `npm run build`, deploy command `npx wrangler deploy`.
Ad network ids go in the `ADS` block at the top of `site/src/main.js`.

Raw files with editable strokes (the "SVG Raw" download) live in `packages/core/raw/` and are
made by [`tools/sharpen_raw.py`](tools/sharpen_raw.py) from Phosphor's own raw files.

## Credits

The icon designs are by **Helena Zhang** and **Tobias Fried** ([Phosphor Icons](https://phosphoricons.com)),
released under the MIT license. Gleavor Icons is an independent project and is not affiliated with or
endorsed by Phosphor. If Phosphor is useful to you, consider
[supporting them too](https://github.com/sponsors/phosphor-icons).

Support Gleavor Icons on [Buy Me a Coffee](https://buymeacoffee.com/gleavor).

## Contributing

Issues and pull requests are welcome: a corner that came out wrong, an icon that differs from
Phosphor's shape, a bug on the site. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Open source under the MIT license. See [LICENSE](LICENSE), which keeps Phosphor's original copyright notice.
