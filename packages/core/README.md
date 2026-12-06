# @gleavor/icons

SVG assets and the searchable catalog for Gleavor Icons: 1,512 sharp-cornered icons in 6 weights.
Based on [Phosphor Icons](https://phosphoricons.com); same file names and catalog format as
`@phosphor-icons/core`.

```bash
npm i @gleavor/icons
```

```ts
import { icons } from "@gleavor/icons";
// [{ name: "house", pascal_name: "House", categories: [...], tags: [...] }, ...]
```

Assets live in `assets/<weight>/<name>[-<weight>].svg`, for example:

```ts
import houseBold from "@gleavor/icons/bold/house-bold.svg";
import house from "@gleavor/icons/regular/house.svg";
```

## Credits and license

Icon designs and catalog by Helena Zhang and Tobias Fried (Phosphor Icons), MIT.
Sharp conversion by Gleavor Icons, MIT. Not affiliated with Phosphor. See [LICENSE](../../LICENSE).
