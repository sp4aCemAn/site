# Agent Guidelines

## Project Overview
A personal-site **Next.js** + **TypeScript** app whose entire interface is one measured monospace
character grid: rain, headings, prose, buttons and embeds are painted cell by cell, with no CSS
layout and no icon sets. All content is driven by a single config file, `src/data/siteConfig.ts`.
There is no route configurator — routes are plain files in `src/app/` that read from the config.

## Tech Stack
- **Framework**: Next.js (App Router, v16.2.6), `output: 'export'`, React Compiler on
- **Language**: TypeScript, React (v19.2.0)
- **Styling**: Tailwind CSS (v4) — theme tokens, the quantized ink classes and a few host/overlay utility classes (no CSS layout for the grid content)
- **Text measurement**: `@chenglou/pretext` (the site's only rendering dependency)
- **Markdown**: our own subset reader; no markdown or HTML renderer in the tree
- **Containerization**: Docker & Docker Compose (dev) and a nginx static runner image
- **Deployment**: static `out/` — GitHub Pages, Vercel, or Docker
- **Scripts**: Makefile (`make run`, `make down`)

## Architecture & Conventions
- **Content**: `src/data/siteConfig.ts` is the single source of truth: `site` (identity + `navLinks`), `socials`, `dotfilesLinks`, `CardLink`, one `ScreenContent` per screen, `articles`, `getNewsItems()` and `getSocialLinks()`.
- **Theme**: pure black background, white text, depth by greyscale opacity. Tokens live in `src/app/globals.css` (`@theme`); the grid font ships with the site (JetBrains Mono via `next/font/local` in `layout.tsx`, `--font-grid-mono`) so every device paints identical cells; there is no header or footer yet.
- **Routing**: Hand-written routes in `src/app/` — `/`, `/news`, `/news/[slug]` (prerendered from `articles` via `generateStaticParams`, `dynamicParams = false`), `/projects`, `/coolstuff`, `/dotfiles`, `/socials` (the last two are centered `FramedCard`s). All are in `navLinks`. Each renders one `<TextScreen title>` (a full-viewport character grid); markdown screens read `homeScreen`, `newsScreen`, `projectsScreen`, `coolStuffScreen` and `articles` from `src/data/siteConfig.ts`, while the dotfiles and socials cards read `dotfilesLinks` and `getSocialLinks()`/`socials`. `getSocialLinks()` derives `CardLink` boxes from `socials` for the `/socials` contact card (Email first as a copy action, then non-empty URLs); empty fields are skipped. `TextScreen` builds the MENU nav from `site.navLinks` and, when `socials.email` is set, inserts an Email copy control immediately before the `socials` nav link (fallback: prepend). It copies via `rainScreen/clipboard.ts` (no `mailto` navigation), swaps the label to `COPIED` for ~1.5s on success and announces it through a polite `aria-live` status; the `/socials` card's Email box uses the same shared helper.
- **Text surface**: `src/components/rainScreen/rainScreen.tsx` owns the grid — `rainGrid.ts` layers rain ink under a stable base of frame + region cells — and provides the `MonoSurface` context (`src/components/text/monoSurface.tsx`), which carries metrics, registration/active/rain controls but no active React state. Children register **regions** (rects in cells) that paint themselves into the grid; region rects are masked so the rain never falls under them, and a region can declare extra `mask` rects for cells it owns but does not paint (composite screens like `FramedCard`). A framed surface (`border && cols >= 7 && rows >= 7`) fills the interior with a one-cell side gap beside the vertical ring borders: rain is confined to columns `2..cols-3` and rows `1..rows-2` (meeting the top/bottom ring rows), with the ring mask keeping border cells protected, and burst puddles paint on the bottom interior row (`rows-2` framed, `rows-1` unframed); unframed surfaces are full bleed (`0..cols-1`, `0..rows-1`). Performance invariants: the base cell matrix persists for the geometry, per-region `draw(state)` results are cached in a `WeakMap`, region mount/unmount rebuilds coalesce into one microtask, hover/focus/press patches the base and commits synchronously once, rain ink tracks only touched rows, and `RainGrid.commit()` returns the same snapshot array when nothing changed. Grid geometry/base rebuilds live in an effect separate from the rain/visibility timer, and `useRegion` re-registers only on the not-ready→ready transition.
- **URL safety**: links go through `src/utils/href.ts` (`classifyHref`): only `http(s)://`, validated `mailto:` and single-slash root-relative paths are allowed; `javascript:`/`data:`/`vbscript:`/`ftp:`, protocol-relative `//`, bare relative paths, credentials, control characters and backslashes are rejected. `TextButton` paints unsafe hrefs as a non-navigable `<span>`, and markdown turns unsafe standalone/inline links back into plain text. Embeds go through `src/components/text/embedUrl.ts`: external embeds are `https://` only, video only from the exact YouTube/Vimeo host allowlist with validated IDs rebuilt into canonical embed URLs (bare 11-char YouTube IDs accepted), images local root-relative single-slash only, and unknown `https://` URLs fall back to a frame embed; `gridEmbed` uses a strict `sandbox`/`allow` for video and an opaque-origin `sandbox` for frames. `getPublicPath` treats only `http(s)://` as absolute, strips basePath trailing slashes and collapses protocol-relative prefixes.
- **Text components**:
  - `text/textButton.tsx` — invisible real `<Link>`/`<a>`/`<button>` with a painted `╔═╗` label; hover/focus/press bolds the glyphs; validates hrefs through `classifyHref`.
  - `text/bigText.tsx` — glyph-font headings (52 blocks, A–Z then a–z).
  - `text/gridText.tsx` — normal prose, wrapped by pretext and painted cell for cell.
  - `text/gridEmbed.tsx` — a real web canvas (YouTube/Vimeo iframe, https frame iframe or image) inside a painted box; renders nothing when `resolveEmbed` rejects the URL.
  - `text/embedUrl.ts` — strict embed URL resolver (video host/ID allowlist, safe image paths, https frame fallback).
  - `text/markdownGrid.ts` + `text/markdownFlow.tsx` — the site's own markdown reader: blocks are measured into cell rows (`flowHeight`, memoized for articles and news blurbs) and painted by the components above. Grammar, URL/embed rules and non-goals are documented in `docs/lms/markdown-rendering.md`; there is deliberately no HTML renderer in the tree.
  - `rainScreen/textScreen.tsx` (screen shell + title + Email copy control), `screenControls.tsx` (`MENU`/`CLOSE`, with the nav and `RAIN ON`/`OFF` rows inside it — the rain toggle is hidden until the menu opens; nav accepts a discriminated `ControlLink[]` of `{ label, href }` or `{ label, onClick }` with optional stable `id`), `screenBody.tsx` (prose, then embeds flowing below it), `framedCard.tsx` (composite card built from non-overlapping regions + `mask`), `clipboard.ts` (shared async/legacy copy helper).
- **Indexing**: the site asks crawlers to stay away — `src/app/robots.ts` disallows every path, `layout.tsx` sets `robots: { index: false, follow: false }` so every document carries `noindex, nofollow`, and `src/app/sitemap.ts` still emits `/sitemap.xml` (both metadata routes need `export const dynamic = "force-static"` under `output: 'export'`). Sitemap URLs are absolute, built from `NEXT_PUBLIC_SITE_URL` + `NEXT_PUBLIC_BASE_PATH`, so a Pages project site is built with `NEXT_PUBLIC_BASE_PATH=/site`.
- **Persisted state**: the rain on/off choice is kept in `localStorage` under `textscreen.rain` (see `readRain`/`writeRain` in `rainScreen.tsx`), because a static export has no server to read a cookie; it is read lazily with a `typeof window` guard so the prerendered HTML stays deterministic, and a `storage` listener keeps other tabs in step.
- **Scrolling**: the surface sizes itself to `max(window rows, reserved + footer + (border ? 2 : 0))` — `reserved` is the largest top-anchored region `reserve`, `footer` is the largest `reserveFooter` footprint, and a bordered frame adds two rows. Top-anchored regions pass `reserve` (rows they need from the top) and bottom-anchored groups report their footprint through `reserveFooter(id, rows)`; `RainScreen` then sets the host's inline height to `rows * lineHeight`, so a screen with more content than fits grows its canvas and the document scrolls instead of clipping. Never read `window` during render for this — the prerendered HTML must match the first client render or React leaves a stale inline height in place (measure in an effect and keep the pre-measure state covered by `min-h-[100svh]`).
- **Grid primitives**: `src/components/text/monoGrid.ts` — `MONO` fallback stack and `gridFontStack()` (reads the `--font-grid-mono` CSS variable that `next/font/local` declares, so the canvas font key always equals the painted font), `measureMonoWidth`/`useMonoMetrics` (pretext measurement defines cols) and `useViewportRows` (defines the windowful), `Cell`, `ringCells`/`writeCells`, and `inkClass` — quantized greyscale via `.pt-i1`…`.pt-i40` in `globals.css`.
- **Big-text fonts**: data arrays in `src/data/fonts/` (52 glyph blocks, `A-Z` then `a-z`), extracted from the FIGlet font collection bundled in the [figlet.js](https://github.com/patorjk/figlet.js) npm package — the rendered samples that identified each style are in `assets/figlet/`. The extraction command is under [Key Commands](#key-commands) and in `docs/lms/components.md` ("Adding a glyph font"); the script copies the font's own authorship comments into the generated header, so keep that attribution. `TextScreen` and `MarkdownFlow` take `fonts: BigFont[]` and paint the first that fits; adding a smaller companion font for narrow screens requires generating the data file, importing it, and adding it to the `fonts` defaults in `src/components/rainScreen/textScreen.tsx` and `src/components/text/markdownFlow.tsx` (or passing a `fonts` prop).
- **Dev-only probes**: `scripts/perf.mjs [url] [throttle]` (rAF cadence, LoAF, CDP perf metrics and row-only mutations under CPU throttling), `scripts/dump-screen.mjs [url] [out.txt]` (sets `localStorage['textscreen.rain']` + reloads instead of clicking RAIN, writes painted row text and prints JSON with `rainOn`, `rows`, `spans`, `classes`, `ink`), `tests/fonttest.mjs [url]`, `tests/inspect-border.mjs [url]`, `tests/inspect-title.mjs [url] [width] [expectedTitle]` all drive system Chrome via `puppeteer-core` using the shared `scripts/lib/browser.mjs` helper (`CHROME_PATH` override or common macOS/Linux paths; row-only `:scope > div.whitespace-pre` selection). The `tests/*.mjs` probes report PASS/FAIL and exit non-zero on failure. Install with `npm install --no-save puppeteer-core`, never a site dependency. See `docs/dev-guidelines/vibe-coding.md` for defaults and details.
- **Paths**: always run public asset paths through `getPublicPath`/`PublicImage` so the GitHub Pages basePath works; `getPublicPath` leaves only `http(s)://` URLs absolute and collapses protocol-relative prefixes.

## Development Workflow
1. **Configure**: Edit `src/data/siteConfig.ts` — identity, `navLinks`, `socials` (including `email`), `dotfilesLinks`, each screen's `blurb`/`embeds` and `articles`.
2. **Customize**: components in `src/components/`; new on-screen content is a region — consume `useMonoSurface()` + `useRegion()` and paint `Cell[][]`.
3. **Deploy**: `npm run build` emits the static `out/` (see `docs/architecture/deployment.md`). Note: `docker-compose.yaml` gives `node_modules` and `.next` anonymous volumes — after dependency or CSS changes run `docker compose down -v && make run`, or stale chunks/CSS will be served.

## Key Commands
- **Dev**: `npm run dev` (Docker: `make run`, i.e. `docker compose up`)
- **Build**: `npm run build` (for Pages: `NEXT_PUBLIC_BASE_PATH=/site NEXT_PUBLIC_SITE_URL=https://<user>.github.io npm run build`)
- **Lint**: `npm run lint`
- **Install**: `npm install`
- **Docker dev**: `make run` (`docker compose up`) — recreate volumes after dep/CSS changes: `make down`
- **Static image**: `docker build -t text-screen . && docker run -p 8080:8080 text-screen`
- **Perf probe**: `npm install --no-save puppeteer-core && node scripts/perf.mjs http://localhost:3000/ 20` (throttle 1–100, default 6; URL default `http://localhost:3470/`)
- **Screen dump**: `node scripts/dump-screen.mjs http://localhost:3000/ /tmp/screen.txt` (defaults `http://localhost:3470/`, `dump.txt`)
- **Probes/tests**: `node tests/fonttest.mjs [url]`, `node tests/inspect-border.mjs [url]`, `node tests/inspect-title.mjs [url] [width] [expectedTitle]`
- **New glyph font**: `npm install --no-save figlet && node scripts/extract-big-font.mjs "Ghost" src/data/fonts/ghost.ts` (validates the font name/header and escapes generated identifiers/names)

## Docs
`docs/architecture/overview.md` (rendering model), `docs/lms/components.md` (region rules),
`docs/lms/markdown-rendering.md` (grammar + non-goals), `docs/lms/content-delivery.md`
(sources and routes), `docs/architecture/deployment.md`, `docs/dev-guidelines/vibe-coding.md`.

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
