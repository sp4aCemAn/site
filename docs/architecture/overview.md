# Project Overview

A personal site whose entire UI is one measured monospace character grid. Text is not
laid out by CSS: it is painted cell by cell, so headings, prose, buttons and embeds all
share one coordinate system — and so does the rain.

## Tech Stack
- **Framework**: Next.js (App Router, package.json `^16.2.6`; lockfile resolves 16.4.5), `output: 'export'`
- **Language**: TypeScript
- **UI Library**: React (v19.2.0) with the React Compiler
- **Styling**: Tailwind CSS (v4) — theme tokens, the quantized ink classes and a few host/overlay utility classes (no CSS layout for the grid content)
- **Text measurement**: [@chenglou/pretext](https://github.com/chenglou/pretext)
- **Markdown**: our own subset reader (`src/components/text/markdownGrid.ts`), no markdown library

## Architecture
- `src/app/` — routes; each page renders a `TextScreen` (`robots.ts`/`sitemap.ts` are metadata routes)
- `src/components/rainScreen/` — the surface: the character grid, the rain simulation, the
  screen shell, the controls, the shared clipboard helper and the per-screen content
- `src/components/text/` — grid primitives and regions: measurement, the region context,
  buttons, big glyphs, prose, embeds, markdown, and strict embed URL resolution (`embedUrl.ts`)
- `src/data/` — `siteConfig.ts` (all content) and `fonts/` (glyph block data)
- `assets/figlet/` — the FIGlet font samples the glyph data was extracted from
- `src/utils/` — `paths.ts` (`getPublicPath`) and `getImage.tsx` (`PublicImage`) for basePath-aware public assets, plus `href.ts` (`classifyHref`/`isExternalHref`) for link safety
- `scripts/` — generators, the shared Chrome helper `scripts/lib/browser.mjs` and dev probes (see `AGENTS.md`)
- `tests/` — standalone Chrome probes for font alignment, border bleed, title ink and the mobile card-rail title; they report PASS/FAIL and exit non-zero on failure (see `docs/dev-guidelines/vibe-coding.md`)

## Rendering model
1. `useMonoMetrics` measures one monospace advance width with pretext; that fixes the column
   count for the surface's width.
2. `useViewportRows` + each region's `reserve` and `reserveFooter` decide the row count:
   `rows = max(viewportRows, reserved + footer + (border ? 2 : 0))`, where `reserved` is the
   largest top-anchored region `reserve`, `footer` is the largest `reserveFooter` footprint
   (the bottom controls), and a bordered frame adds two rows. The canvas is at least a
   windowful tall and grows when content needs more, so long pages scroll.
3. Every frame the rain writes its cells into a scratch layer; a stable base layer (frame ring
   + region cells) wins wherever they overlap. Region rects and extra `mask` rects are keep-outs
   so rain never paints under a label, embed, or composite-card gap. On a framed screen
   (`border && cols >= 7 && rows >= 7`) rain fills the interior up to the ring — columns
   `1..cols-2`, rows `1..rows-2` — while the ring mask keeps border cells protected; burst
   puddles paint on the bottom interior row (`rows-2` framed, `rows-1` unframed). Unframed
   screens are full bleed (`0..cols-1`, `0..rows-1`).
4. Rows are recomposed only when their cells changed, unchanged rows keep their array identity,
   and ink depth uses 40 quantized greyscale classes rather than inline styles. Rain ink tracks
   the rows actually touched since the last clear; `RainGrid.commit()` returns the same snapshot
   array when nothing changed, resizing to the same dimensions is a no-op, and `resize` leaves
   base allocation to `setBase` instead of allocating twice.
5. The surface keeps one persistent base matrix per geometry and caches each region's
   `draw(state)` results per state in a `WeakMap`, so active-state changes patch the base matrix
   in place; geometry/base rebuilds live in an effect separate from the rain/visibility timer
   (toggling rain or visibility never resizes or rebuilds the grid, and stopping clears the last
   frame's ink). Region mount/unmount batches coalesce into one microtask rebuild; hover/focus/
   press patches the base and commits synchronously once, with no active React state in the
   `MonoSurface` context. `useRegion` re-registers only on the not-ready→ready transition, and
   article/news flow heights (`articleBlocks`, `flowHeight`, the news blurb) are memoized.

## Visitor state
The only preference kept is rain on/off, in `localStorage` (`textscreen.rain`) rather than a
cookie: the export is served as static files, so nothing ever reads a cookie server-side, and a
cookie would ride along on every request for no benefit. It is read behind a `typeof window`
guard to keep the prerendered HTML identical to the first client render. The Email copy
control's `COPIED` label is transient component state (~1.5s) plus a polite `aria-live` status,
not persisted.

## Entry Points
- **Screen shell**: `src/components/rainScreen/textScreen.tsx`
- **Routes**: `src/app/page.tsx`, `src/app/news/`, `src/app/projects/`, `src/app/coolstuff/`,
  `src/app/dotfiles/`, `src/app/socials/`
- **Layout**: `src/app/layout.tsx` (theme only — there is no header or footer yet)
- **Content**: `src/data/siteConfig.ts` and `src/data/fonts/`
- **Utils**: `src/utils/paths.ts` (`getPublicPath`), `src/utils/getImage.tsx` (`PublicImage`),
  `src/utils/href.ts` (`classifyHref`/`isExternalHref`)
- **Dev probes**: `scripts/` (shared helper `scripts/lib/browser.mjs`) and `tests/` (see `AGENTS.md`)
