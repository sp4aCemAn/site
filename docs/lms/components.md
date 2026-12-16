# Region Construction Guidelines

Everything visible is a *region* of the character grid or a producer of cells inside it.

## Two kinds of component
- **Producers** (`gridText`, `bigText`, `gridEmbed`, `textButton`) register a `Region` —
  `{ id, rect, draw(state), reserve?, mask? }` — with `useRegion()`. The surface composes their
  cells; they never touch layout CSS. `gridText` and `bigText` render `null`; `gridEmbed` and
  `textButton` also render a real overlay DOM node (an `<iframe>`/`<img>`, or an invisible
  focusable `<Link>`/`<a>`/`<button>`) positioned in pixels over the region rect.
- **Screens** (`textScreen`, `screenBody`, `newsList`, `articleBody`) decide *where* regions go
  and how tall they are, using the pure measuring helpers so a full document is placed in one
  pass rather than a `useState` conversation.

## Rules
- **Ids just need to be unique and stable within a surface.** Re-registering with the same id
  replaces the region in place. Components currently mix readable names and composed prefixes —
  e.g. `menu`/`rain`, `bigtext-${font.name}-${text}-${row}-${col}-${align}`, `${id}-${index}-p`
  — rather than one enforced pattern.
- **Geometry is in cells, never pixels.** Position with `col`/`row` (+ `anchor`, `align`);
  convert to pixels only when a real DOM node is needed (`gridEmbed`, the invisible `textButton`).
- **Reserve the rows you take.** A top-anchored region passes `reserve: row + rows` so the canvas
  grows; bottom-anchored groups report a footprint through `reserveFooter(id, rows)`.
- **Regions must not overlap.** `stampRegions` writes every cell a region covers, later ones
  erasing earlier ones, and registration order is not guaranteed. Composite screens (a card
  frame with buttons inside) therefore paint as several non-overlapping regions — and the gaps
  between them are declared as extra `mask` rects on one of the regions, so the rain is kept
  out of cells that belong to the composite but are painted by nobody.
- **Measure before you paint.** Row counts come from `wrapLines` and `flowHeight` (which uses the
  module-private `blockRows` in `markdownFlow.tsx`), all arithmetic on the monospace cell width —
  no DOM round trips, no reflow loops.
- **Font sizes are props on the surface, not on the region**: a region inherits `fontSize`,
  `lineHeight` and `charWidth` from `useMonoSurface().metrics`.
- **Interaction is text.** Hover/focus/press bold the label and its box (`pt-b`); the DOM
  affordances are the invisible, focusable `<Link>`/`<a>`/`<button>` with its `sr-only` text,
  plus the real `<iframe>`/`<img>` inside `gridEmbed`.
- **Depth is greyscale**: pick an opacity and let `inkClass` quantize it to the 40 `.pt-i*`
  classes; do not write inline styles per glyph run.

## Accessibility
Real elements, real order: root-relative hrefs render `Link` (with trailing-slash normalization)
unless `external` is set; other hrefs render `<a>`, with `target="_blank"` and
`rel="noopener noreferrer"` when `external` is true or the href starts with `http(s)://`;
actions (`onClick`, no `href`) render `<button>`. Focus must be visible in the painting, since
there is no outline.

## Adding a glyph font
```bash
npm install --no-save figlet
node scripts/extract-big-font.mjs "Ghost" src/data/fonts/ghost.ts
```
`assets/figlet/` holds the rendered samples the fonts were identified from. `TextScreen` and
`MarkdownFlow` take `fonts: BigFont[]` and paint the first that fits the viewport, largest first.
A new font is not data-only: import the generated `BigFont` and add it to the `fonts` defaults in
`src/components/rainScreen/textScreen.tsx` and `src/components/text/markdownFlow.tsx` (or pass a
`fonts` prop).
