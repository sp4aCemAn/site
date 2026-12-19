# Region Construction Guidelines

Everything visible is a *region* of the character grid or a producer of cells inside it.

## Two kinds of component
- **Producers** (`gridText`, `bigText`, `gridEmbed`, `textButton`) register a `Region` —
  `{ id, rect, draw(state), reserve?, mask? }` — with `useRegion()`. The surface composes their
  cells; they never touch layout CSS. `gridText` and `bigText` render `null`; `gridEmbed` and
  `textButton` also render a real overlay DOM node (an `<iframe>`/`<img>`, or an invisible
  focusable `<Link>`/`<a>`/`<button>` — or a non-navigable `<span>` for an unsafe href)
  positioned in pixels over the region rect. `gridEmbed` renders nothing when `resolveEmbed`
  rejects the URL.
- **Screens** (`textScreen`, `screenBody`, `newsList`, `articleBody`, `coolProjectsBody`,
  `projectsCoolStuffButton`, `framedCard`, plus the `screenTitleContext` contract shared by
  `textScreen` and `framedCard`) decide *where* regions go and how tall they are, using the pure
  measuring helpers so a full document is placed in one pass rather than a `useState`
  conversation. `articleBody` memoizes `articleBlocks`/`flowHeight`; `newsList` memoizes the
  blurb and its `flowHeight`; `coolProjectsBody` memos the live project list, intro height and
  per-project placement, sizing each frame through `resolveCoolSize`; `projectsCoolStuffButton`
  is the bottom-anchored `COOL STUFF` `TextButton` on `/projects` that links to `/coolstuff/`
  and reserves its footprint through `reserveFooter`.

## Rules
- **Ids just need to be unique and stable within a surface.** Re-registering with the same id
  replaces the region in place. Components currently mix readable names and composed prefixes —
  e.g. `menu`/`rain`, `bigtext-${font.name}-${text}-${row}-${col}-${align}`, `${id}-${index}-p`
  — rather than one enforced pattern.
- **Geometry is in cells, never pixels.** Position with `col`/`row` (+ `anchor`, `align`);
  convert to pixels only when a real DOM node is needed (`gridEmbed`, the invisible `textButton`).
- **Reserve the rows you take.** A top-anchored region passes `reserve: row + rows` so the canvas
  grows; bottom-anchored groups report a footprint through `reserveFooter(id, rows)` and release
  it with `reserveFooter(id, 0)` on unmount.
- **Regions must not overlap.** `stampRegions` writes every cell a region covers, later ones
  erasing earlier ones, and registration order is not guaranteed. Composite screens (a card
  frame with buttons inside) therefore paint as several non-overlapping regions — and the gaps
  between them are declared as extra `mask` rects on one of the regions, so the rain is kept
  out of cells that belong to the composite but are painted by nobody.
- **Framed screens fill the interior up to the ring.** A framed surface
  (`border && cols >= 7 && rows >= 7`) masks its ring and confines rain to columns
  `1..cols-2`, rows `1..rows-2`, so rain meets the ring on every side without painting on it.
  Burst puddles paint on the bottom interior row (`rows-2` framed, `rows-1` unframed).
  Unframed surfaces are full bleed (`0..cols-1`, `0..rows-1`).
- **Draws are cached; keep regions memoized and `draw` pure.** The surface keeps one persistent
  base cell matrix per geometry and caches each region's `draw(state)` per state in a `WeakMap`
  keyed by the memoized region object, so a new region object invalidates its cache. Region
  mount/unmount batches coalesce into one microtask base rebuild; active-state changes clear and
  re-stamp only the previously and newly active regions, patch the base matrix in place and mark
  only their rows dirty (`RainGrid.patchBase`) without rescanning the keep-out mask, and commit
  synchronously once without exposing active React state through `MonoSurface`. `useRegion`
  re-registers only on the not-ready→ready transition, so a region positioned from the bottom
  must include `metrics.rows` in its own memo.
- **Rain keeps its own books.** `RainGrid` tracks the rows actually touched by ink and clears
  only those, and `commit()` returns the same snapshot array when nothing changed. Geometry/base
  rebuilds are in an effect separate from the rain/visibility timer, so toggling rain or
  visibility never resizes or rebuilds the grid (stopping clears the last ink and paints once).
  Visibility is sampled at mount (a background tab paints no rain until shown), the burst wave is
  keyed by mode and geometry, and `prefers-reduced-motion` paints one cleared frame with no timer.
- **Measure before you paint.** Row counts come from `wrapLines` and `flowHeight` (whose
  module-private `blockRows` in `markdownFlow.tsx` uses `bigTextRectHeight` for `#` headings,
  wrapped lines for other headings, two frame rows for code, and `textButtonRows` for links;
  `flowHeight` and `MarkdownFlow` both default to `gap: 1`), plus the shared `bigTextRectHeight`,
  `textButtonRows` and `TITLE_TOP` (17, first body row below the title) constants — all
  arithmetic on the monospace cell width, no DOM round trips, no reflow loops.
- **Font sizes are props on the surface, not on the region**: a region inherits `fontSize`,
  `lineHeight` and `charWidth` from `useMonoSurface().metrics`.
- **Interaction is text.** Hover/focus/press bold the label and its box (`pt-b`); calling
  `setActive` patches the base and commits once. The DOM affordances are the invisible,
  focusable `<Link>`/`<a>`/`<button>` with its `sr-only` text, plus the real `<iframe>`/`<img>`
  inside `gridEmbed`. The only copy action in config is `TextScreen`'s MENU Email control; it
  uses the shared `src/components/rainScreen/clipboard.ts` helper: secure-context Clipboard API
  with a private hidden-textarea `legacyCopy` fallback (appends inside its `try`, restores focus
  and selection best-effort) that never marks the focused textarea `aria-hidden`. It swaps to
  `COPIED` for ~1.5s on success and announces via a polite
  `aria-live` status. `FramedCard`/`CardLink.copy` still support copy boxes, but
  `getSocialLinks()` emits URL boxes only, so the `/socials` card has no Email box.
- **Unsafe URLs never paint a live control.** `TextButton` classifies hrefs through
  `src/utils/href.ts`: only `http(s)://`, validated `mailto:` and single-slash root-relative
  paths are allowed; unsafe hrefs render a non-navigable `<span>`. `GridEmbed` resolves through
  `src/components/text/embedUrl.ts`: external embeds are `https://` only, videos use the exact
  YouTube/Vimeo host allowlist with validated IDs rebuilt to canonical embed URLs, images are
  local root-relative single-slash paths only, and frame fallbacks are `https://` with an
  opaque-origin sandbox. Video iframes use
  `sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"` with
  `encrypted-media; picture-in-picture; fullscreen` and `allowFullScreen`; frame iframes use
  `sandbox="allow-scripts allow-popups"` only. Embed size hints are clamped to 4–200 columns
  and 3–60 rows (`hintCells`, and `MarkdownFlow` clamps painted rows to 3–60). Public asset paths
  go through `src/utils/paths.ts` (`getPublicPath`), which rejects unsafe inputs as `''`
  (empty, backslash, control/space, `//`, non-http(s) schemes) instead of rewriting them, and
  `PublicImage` renders `null` for a rejected path. Details and markdown handling are in
  `docs/lms/markdown-rendering.md`.
- **Depth is greyscale**: pick an opacity and let `inkClass` quantize it to the 40 `.pt-i*`
  classes; do not write inline styles per glyph run.

## Mobile layout
The narrow-viewport layout is viewport-driven, not fit-driven. `screenTitleContext.ts`
(`ScreenTitleContext` + `useScreenTitle` + `useMobileLayout`) is the shared contract between
`ScreenTitle` in `textScreen.tsx` and `framedCard.tsx`: `TextScreen` measures
`window.matchMedia('(max-width: 767px)')` (CSS px, matching Tailwind's `md` edge — independent of
grid `cols`/`fontSize`) and provides `{ title, fonts, cardCarriesTitle, mobile }` to its subtree.
- **Card screens relocate the title on mobile.** The card routes opt in explicitly with
  `<TextScreen title={…} titleInCard>` (`/dotfiles` and `/socials` do); `TextScreen` passes that
  as `cardCarriesTitle` in the context. It cannot be inferred from children because they cross
  the RSC boundary as client references. When `mobile && cardCarriesTitle && metrics.cols >= 30`
  (the card can render), `ScreenTitle` renders `null` and `FramedCard` paints
  `title.toUpperCase()` bold in its top-rail label. On desktop (`>= 768px`) the normal
  `BigText`/fallback title is kept, and `FramedCard` uses its optional `label` prop instead
  (default `''` = no label; `/dotfiles` and `/socials` pass none).
- **Why viewport-based:** gothic `socials` (34 cols) and `dotfiles` (39 cols) still fit a ~390px
  phone (~46 cols), so a "title font fits" check never activated on phones and left the desktop
  title active. An earlier fit-based iteration was replaced by the viewport breakpoint.

### Known issues / open items
- `useMobileLayout` starts `false` and flips in an effect after mount, so mobile can briefly
  render/paint the desktop title and layout before settling.
- On mobile the card keeps its default `row = TITLE_TOP` (17), leaving the omitted title's rows as
  blank space at the top of the card.
- `tests/inspect-card.mjs` covers the mobile handoff on `/socials` and `/dotfiles` at 390px (rail
  title, no stray top title) and 240px (fallback title, since `FramedCard` cannot render); other
  widths and the one-commit desktop-title flicker remain browser-only checks.
- `ScreenTitle` is hidden on mobile even when the title would fit (provided the card can render,
  `cols >= 30`), and only card screens relocate it — all other screens (`/`, `/news`,
  `/news/[slug]`, `/projects`, `/coolstuff`) still use the `BigText`/fallback title at every
  width.
- The breakpoint is fixed at 767 CSS px, independent of the grid's measured columns or font size.
- For non-card screens `cardCarriesTitle` is `false` (no `titleInCard`), so the context flag
  changes nothing there.

## Accessibility
Real elements, real order: `TextButton` classifies hrefs with `classifyHref`. Root-relative
hrefs render `Link` with trailing-slash normalization unless `external` is set; other safe
hrefs render `<a>`, with `target="_blank"` and `rel="noopener noreferrer"` when `external` is
true or the href is a classified external `http(s)` URL; mailto links open in a new tab only
when marked external (markdown does); actions (`onClick`, no `href`) render `<button>`; unsafe
hrefs render a non-navigable `<span>`. Focus must be visible in the painting, since there is no
outline.

## Adding a glyph font
```bash
npm install --no-save figlet
node scripts/extract-big-font.mjs "Ghost" src/data/fonts/ghost.ts
```
`assets/figlet/` holds the rendered samples the fonts were identified from. The extractor
validates the FIGlet font name (`[A-Za-z0-9][A-Za-z0-9 _-]*`) and header signature/height and
escapes the generated identifier/name. `TextScreen` and `MarkdownFlow` take `fonts: BigFont[]`
and paint the first that fits the viewport, largest first. A new font is not data-only: import
the generated `BigFont` and add it to the `fonts` defaults in
`src/components/rainScreen/textScreen.tsx` and `src/components/text/markdownFlow.tsx` (or pass a
`fonts` prop).
