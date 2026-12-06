# @gleavor/icons-react

Sharp-cornered icons for React: 1,512 icons in 6 weights (thin, light, regular, bold, fill,
duotone), with square caps and miter joins. Based on [Phosphor Icons](https://phosphoricons.com)
and API-compatible with `@phosphor-icons/react`.

```bash
npm i @gleavor/icons-react
```

```jsx
import { Horse, Heart, Cube } from "@gleavor/icons-react";

const App = () => (
  <main>
    <Horse />
    <Heart color="#AE2983" weight="fill" size={32} />
    <Cube color="teal" weight="duotone" />
  </main>
);
```

### Drop-in replacement for Phosphor

```bash
npm i @phosphor-icons/react@npm:@gleavor/icons-react
```

Your existing `import { ... } from "@phosphor-icons/react"` lines keep working and render the sharp
versions.

### Props

| Prop | Type | Default |
|---|---|---|
| `color` | string | `currentColor` |
| `size` | number or string | `1em` |
| `weight` | `"thin" \| "light" \| "regular" \| "bold" \| "fill" \| "duotone"` | `"regular"` |
| `mirrored` | boolean | `false` |
| `alt` | string | none |

`IconContext` works the same way as in Phosphor, to set defaults for a whole tree:

```jsx
import { IconContext, House } from "@gleavor/icons-react";

<IconContext.Provider value={{ color: "limegreen", size: 32, weight: "bold" }}>
  <House />
</IconContext.Provider>
```

For React Server Components, import from `@gleavor/icons-react/ssr`.

## Credits and license

Icon designs by Helena Zhang and Tobias Fried (Phosphor Icons), component code adapted from
`@phosphor-icons/react` by Tobias Fried. Both MIT. Gleavor Icons is not affiliated with Phosphor.
See [LICENSE](../../LICENSE).
