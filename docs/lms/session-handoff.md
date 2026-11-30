# Session Handoff

Read this first when picking up the site in a new session. It records where the last
session left off and the work that is pinned but not done. `AGENTS.md` remains the
source of truth for architecture and conventions; this file only adds state on top of it.

## Baseline state (verified)

- `npm run lint` and `npm run build` both pass. Build emits 12 static pages.
- A `NEXT_PUBLIC_BASE_PATH=/site` build was verified end to end: `/_next/*` asset URLs
  and sitemap URLs are correctly `/site`-prefixed (`basePath` now lives in
  `next.config.ts`, read from the same env var the rest of the site code uses).
- `eslint-config-next` is pinned to `^16.2.6` to match `next` (was stuck on 15.x).
- `tools/configurator/` was removed from this branch. The real tool lives on the
  `configurator-tool` branch (see `docs/dev-guidelines/site-configurator.md`).
- The maintainer's machine is Linux with no Chrome installed: the puppeteer probes
  (`scripts/perf.mjs`, `scripts/dump-screen.mjs`, `tests/*.mjs`) hardcode a macOS
  Chrome path and were NOT run this session. Screen-dump verification was done by
  reading the owner's pasted terminal output instead.
- `next-env.d.ts` flips between `.next/types` and `.next/dev/types` imports depending
  on whether `build` or `dev` ran last. It is generated; do not treat its churn as a
  code change.

## Pinned: inline links inside GridText are not clickable

Owner-visible symptom: a paragraph like `` nvim config: [link](https://…) `` paints as
`nvim config: link → github.com` and nothing in that line can be clicked, hovered or
focused.

What the owner asked for (pin this, do not re-scope it): the whole
`link → host` string should be one clickable hit target, with a hover-only affordance —
the owner floated an underbar that appears only on hover. The owner then deferred it as
not-a-quick-fix, so it is parked here until they unpark it.

Why it is not a quick fix (context for the next session):

- `GridText` paints prose as one region: a single rect plus a `draw()` that returns
  `Cell[][]`. There is no notion of a sub-rect being interactive.
- `TextButton` is the only interactive pattern today: it owns its own rect, uses
  `setActive(id, state)` for hover/focus/press, and an invisible real `<a>` positioned
  over the rect does hit-testing. An inline link needs that same state machine but for
  a sub-rect *inside* a painted text region.
- Wrapping makes it hard: `inlineToText` (`markdownGrid.ts`) flattens
  `[label](href)` into text before wrapping (`wrapParagraph` in `gridText.tsx`, pretext
  line breaking), so the link's cells can split across lines and their positions are
  only known after wrap. A fix needs link spans tracked through the wrap, one or more
  hit rects derived from the wrapped positions, and re-registration on resize.
- Files that would be touched: `markdownGrid.ts` (keep link spans in the block model),
  `gridText.tsx` (paint + expose sub-rects), `textButton.tsx` or a new inline-link
  component (state + real `<a>`), `markdownFlow.tsx` (paragraph case).

Design discussion the owner explicitly wants live, not in this doc: the dotfiles and
socials pages. Do not start building them unprompted; they are pending a conversation
about layout and content.
