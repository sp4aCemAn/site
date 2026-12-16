# Vibe Coding Guidelines

"Vibe coding" here means working with the agent at the level of intent and structure, and
letting it handle the mechanical parts — as long as the interfaces stay honest.

## 1. The interface is the contract
The grid's contract is a region: `{ id, rect, draw(state), reserve?, mask? }` plus the cell
type `{ glyph, opacity, bold }`. Keep the region object memoized and `draw` pure — the surface
caches each region's draw per state, patches one persistent base matrix for active changes, and
coalesces region registration into one microtask rebuild. `useRegion` only re-registers on the
not-ready→ready transition. Anything that obeys the contract composes with everything else
without touching the surface, so when a new screen is needed, define its shape first (data in
`src/data/siteConfig.ts`, placement in a `Screen*` component) and let the fill-in work be
generated.

## 2. Cells, not pixels
Layout questions are asked in rows and columns. Before writing code for a placement problem,
check whether it is really a measuring problem — `flowHeight` (with its internal `blockRows`)
and `wrapLines` are pure functions, which is what lets a heading flow, a news list and a nav
row coexist without state ping-pong.

## 3. Keep the context small
- One region per file, named for what it paints (`gridText`, `bigText`, `textButton`,
  `gridEmbed`), not for what page it appears on.
- Point the agent at the two or three files a change actually touches. `AGENTS.md` lists the
  map; `docs/lms/components.md` lists the rules.
- Prefer data edits (`siteConfig.ts`, `src/data/fonts/`) over component edits when the look is
  the only thing changing.

## 4. Text carries the interface
No icon sets, no CSS chrome, no HTML renderer. If a control needs to exist, it is a real
`Link`/`button` (or a non-navigable `<span>` when an href fails `classifyHref`) whose visible
state is drawn as glyphs — which also means every affordance has to survive being read aloud or
navigated by keyboard. Links and embeds validate URLs through `src/utils/href.ts` and
`src/components/text/embedUrl.ts` before rendering a real element; copy actions use the shared
`clipboard.ts` helper and announce success through a polite live region.

## 5. Verify by looking
Painted screens are easy to get subtly wrong. The probes drive system Chrome via `puppeteer-core`
(dev-only: `npm install --no-save puppeteer-core`, never a site dependency) and share
`scripts/lib/browser.mjs`. That helper finds Chrome via `CHROME_PATH` or common macOS/Linux
install paths, waits for the grid host and row divs (`GRID_HOST_SELECTOR`,
`GRID_ROW_SELECTOR = ':scope > div.whitespace-pre'`), and provides `withBrowser`, `waitFrames`
and `waitForGridReady`.

- `node scripts/perf.mjs [url] [throttle]` (defaults `http://localhost:3470/`, throttle `6`;
  throttle must be `1`–`100`) loads, throttles CPU, warms up 1.5s, then samples for ~4s. It
  reports rAF cadence (`medianFrameMs`, `p95FrameMs`, `maxFrameMs`, `droppedFrames` > 25ms),
  Long Animation Frame entries when supported (count/duration/script vs style-layout split),
  CDP `Performance.getMetrics` deltas (`taskMs`, `scriptMs`, `layoutMs`, `recalcStyleMs`; true
  raster paint time is not exposed), and mutation batches on painted rows only. It also prints
  row/span counts.
- `node scripts/dump-screen.mjs [url] [out.txt]` (defaults `http://localhost:3470/`, `dump.txt`)
  sets `localStorage['textscreen.rain']` and reloads rather than clicking the `RAIN` button
  (which only exists after `MENU` opens). Rain off writes the painted row text (rows only,
  controls/embeds excluded) to `out.txt`; rain on waits for ink and prints JSON with `rainOn`,
  `rows`, `spans`, `classes` and `ink`.
- `node tests/fonttest.mjs [url]` (default `http://localhost:3000/`) audits per-glyph advance
  ratios with the host's computed font stack/size at desktop and mobile sizes (tolerance 0.01),
  checks loaded fonts and horizontal overflow, writes `/tmp/fonttest-*.png`, and exits non-zero
  on failure.
- `node tests/inspect-border.mjs [url]` is a diagnostic probe that checks ring integrity, row
  widths, the one-cell side gap beside the vertical ring borders (middle rows' columns 1 and
  `cols-2` stay rain-free, while rows 1/`rows-2` may carry rain), and post-resize stability
  (after 45 frames); it saves a screenshot under `os.tmpdir()` and exits non-zero on failure.
- `node tests/inspect-title.mjs [url] [width] [expectedTitle]` locates the bordered `BigText`
  title or narrow-screen fallback title, validates it against the screen's section `aria-label`
  (and optional expected title), reports span classes/computed opacity, and exits non-zero if
  the title is missing or mismatched.

These are the cheapest way to catch a regression the type checker cannot see.

## Why this works
The heavy lifting — measurement, quantized ink, dirty-row bookkeeping, keep-out masks — is
already mechanical and already covered by those probes, so review time goes to the thing that
actually needs judgement: whether the page reads as one screen.
