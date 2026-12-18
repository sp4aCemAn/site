# Session Handoff

Read this first when picking up the site in a new session. It records where the last
session left off and the work that is pinned but not done. `AGENTS.md` remains the
source of truth for architecture and conventions; this file only adds state on top of it.

## Baseline state (verified)

- `npm run lint` (0 errors; the known unused-import warning at `src/app/robots.ts:2` remains)
  and `npm run build` both pass (Next 16.4.5). The build renders every route, the placeholder
  `/news/unpublished` page, `robots.txt` and `sitemap.xml` (Next reports 12 static pages);
  `out/sitemap.xml` lists the `navLinks` routes plus `/coolstuff/`.
- All seven routes exist: `/`, `/news`, `/news/[slug]`, `/projects`, `/coolstuff`,
  `/dotfiles` and `/socials`. `/dotfiles` and `/socials` are centered `FramedCard`s built from
  `dotfilesLinks` and `getSocialLinks()` and pass `titleInCard` to `TextScreen`; there is no
  Email box on `/socials` (Email copy lives in the MENU). `/coolstuff` is an unlisted page
  reached from the `COOL STUFF` button at the bottom of `/projects`.
- A `NEXT_PUBLIC_BASE_PATH=/site` build was verified end to end in an earlier session:
  `/_next/*` asset URLs and sitemap URLs are correctly `/site`-prefixed (`basePath` lives in
  `next.config.ts`, read from the same env var the rest of the site code uses). The custom
  domain `sp4aceman.com` at the site root (`base_path: ""` in the Pages workflow) is the
  primary deployment target; the `/site` project-page setup is the alternative. The workflow
  does not yet set `NEXT_PUBLIC_SITE_URL=https://sp4aceman.com` (infra task pending).
- `next` and `eslint-config-next` are `^16.2.6` in `package.json`; the lockfile currently
  resolves Next `16.4.5`.
- `tools/configurator/` was removed from this branch. The real tool lives on the
  `configurator-tool` branch (see `docs/dev-guidelines/site-configurator.md`).
- The browser probes (`scripts/perf.mjs`, `scripts/dump-screen.mjs`, `tests/*.mjs`) share
  `scripts/lib/browser.mjs`: `CHROME_PATH` when set (must be an executable file) or the first
  existing macOS/Linux Chrome/Chromium candidate; `urlArg` accepts only `http(s)://` targets;
  `createReporter` prints PASS/FAIL lines and sets a non-zero exit code on failure.
  `tests/inspect-border.mjs` requires rain ink unless the stored `textscreen.rain` is `off`;
  `tests/inspect-title.mjs` requires the expected title argument
  (`node tests/inspect-title.mjs [url] [width] <expectedTitle>`); `tests/fonttest.mjs` requires
  the grid font family itself; `tests/inspect-card.mjs` checks the mobile card-rail title
  handoff on `/socials` and `/dotfiles` (390px rail title, 240px fallback). The probes were
  not run in the T1 docs session, which used `lint`, `build` and the static sitemap check only.
- `next-env.d.ts` flips between `.next/types` and `.next/dev/types` imports depending on
  whether `build` or `dev` ran last. It is generated; do not treat its churn as a code change.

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

## In flight

The work packages in `docs/lms/audit-proposal.md` (§6) are being implemented task by
task. Merged to `main`: T2 layout/measurement contract and card clipping, T3 render/rain
performance, T4 shared helpers (`getPublicPath` now rejects unsafe paths as `''` and
`PublicImage` renders `null` for them), T6 probe strengthening (including
`tests/inspect-card.mjs`). T1 (`fix/docs-reconcile`) reconciled the docs with the
owner's decisions and the merged code: Email copy is the MENU control only (no
`/socials` Email box), `/coolstuff` stays unlisted in the MENU but is listed in the
sitemap, the custom domain `sp4aceman.com` is canonical, and the mobile title handoff
is opt-in via `TextScreen`'s `titleInCard` prop. Still open per the proposal: T5 infra
hardening (workflow `NEXT_PUBLIC_SITE_URL`, nginx headers/cache, Dockerfile) and T7
minor cleanups (`robots.ts` unused import and friends). `AGENTS.md` and
`docs/architecture/deployment.md` follow from the coordinator after merges.
