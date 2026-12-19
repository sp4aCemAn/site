# Session Handoff

Read this first when picking up the site in a new session. It records where the last
session left off and the work that is pinned but not done. `AGENTS.md` remains the
source of truth for architecture and conventions; this file only adds state on top of it.

## Baseline state (verified)

- `npm run lint` passes with 0 errors / 0 warnings (`@typescript-eslint/no-unused-vars` is an
  error; the old `robots.ts` warning is fixed) and `npm run build` passes (Next 16.4.5,
  12 static pages). `out/sitemap.xml` lists the `navLinks` routes plus `/coolstuff/`, and
  with `NEXT_PUBLIC_SITE_URL=https://sp4aceman.com` it uses that origin.
- Node.js `>=24` is required (`engines.node` in `package.json`; CI and Docker use Node 24) and
  `@types/node` is `^24`. There is no `npm start`: `npm run build` emits the static `out/`.
- All seven routes exist: `/`, `/news`, `/news/[slug]`, `/projects`, `/coolstuff`,
  `/dotfiles` and `/socials`. `/dotfiles` and `/socials` are centered `FramedCard`s built from
  `dotfilesScreen.lines` + `dotfilesLinks` and `site`/`socials` via `getSocialLinks()`, and both
  pass `titleInCard` to `TextScreen`; there is no Email box on `/socials` (Email copy lives in
  the MENU). `/coolstuff` is an unlisted page reached from the `COOL STUFF` button at the
  bottom of `/projects`.
- Deployment: the custom domain `sp4aceman.com` at the site root is canonical — the Pages
  workflow sets `base_path: ""` and `NEXT_PUBLIC_SITE_URL=https://sp4aceman.com`, uses Node 24,
  pins actions to full SHAs, runs `npm run lint`, `npx tsc --noEmit` and `npm run build` on
  pushes to `main`, `workflow_dispatch` and `pull_request` (PRs validate without uploading or
  deploying), and grants least-privilege permissions (`contents: read` default; build
  `contents: read` + `pages: read`; deploy `pages: write` + `id-token: write` with `pages`
  concurrency). The `/site` project-page setup (`NEXT_PUBLIC_BASE_PATH=/site`) remains the
  alternative and was verified end to end in an earlier session. The workflow has not yet been
  exercised by a real GitHub Actions run.
- Container/dev: `Dockerfile` uses digest-pinned Docker Official Images (`node:24-alpine3.22`,
  `nginx:1.28.0-alpine3.21`), npm-only, with `.dockerignore` filtering the build context; the
  unprivileged nginx runner serves `out/` on 8080 with a `/` `HEALTHCHECK`. `nginx.conf` sets
  `server_tokens off`, the four security headers (repeated in `/_next/`), a single
  `Cache-Control: max-age=31536000` on `/_next/`, and `gzip_vary on`; no CSP is shipped and
  `access_log off` is kept. `make run` = `docker compose up --build`; `make run-podman` uses
  `compose.podman.yaml`; `make down` drops the `node_modules`/`.next` volumes. The image build
  and header/cache/healthcheck checks passed on `main`; `make run-podman` has not been run
  (Podman is not installed — only `docker compose -f ... config` and `make -n` were checked).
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
  handoff on `/socials` and `/dotfiles` (390px rail title, 240px fallback). All probes passed
  on `main` (inspect-card 4/4, inspect-title, inspect-border 3/3, fonttest 2/2); this docs pass
  ran `lint`, `build` and the static sitemap check only.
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

All work packages in `docs/lms/audit-proposal.md` (§6) are implemented and merged on `main`
(see the status note at the top of that file): T1 docs/config reconciliation, T2
markdown/layout measurement contract, T3 render and rain performance, T4 shared helpers, T5
container/CI/nginx/package hardening, T6 probe strengthening and T7 minor cleanups. The owner
decisions recorded by T1 stand: Email copy is the MENU control only (no `/socials` Email
box), `/coolstuff` stays unlisted in the MENU but is listed in the sitemap, the custom domain
`sp4aceman.com` is canonical, and the mobile title handoff is opt-in via `TextScreen`'s
`titleInCard` prop.

Remaining unverified or unchanged:
- An actual GitHub Actions run: the workflow has not been executed on GitHub.
- Podman: `make run-podman` has not been run (Podman not installed; only
  `docker compose -f docker-compose.yaml -f compose.podman.yaml config` and `make -n` were
  checked).
- No CSP is shipped (security headers only), and nginx keeps `access_log off`.
- The inline-links pin above stays parked until the owner unparkes it.
- Coordinator-owned docs (`AGENTS.md`, `docs/architecture/deployment.md`) receive the final
  T5/T7 sync after this docs pass.
