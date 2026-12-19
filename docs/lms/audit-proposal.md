# Audit Proposal

Date: 2026-12-18 · Status: **Proposal — not yet authorized** · Scope: `main` at `ae1d6a0`

This document turns the 12-agent read-only audit into a prioritized plan. It proposes work; it does not
authorize any of it, and nothing else in the tree was changed for it.

## Implementation status (2026-12-18)

All proposed work packages are implemented and merged on `main` (at `c6b47bc`): T1
docs/config reconciliation, T2 markdown/layout measurement contract, T3 render and rain
performance, T4 shared helpers, T5 container/CI/nginx/package hardening, T6 probe
strengthening and T7 minor cleanups. Verified on `main`: `npm run lint` (0 errors /
0 warnings), `npm run build` (12 pages; sitemap includes `/coolstuff/` and honours
`NEXT_PUBLIC_SITE_URL`), the Docker image build, headers/cache/healthcheck checks, and all
browser probes. Remaining unverified or unchanged: an actual GitHub Actions run (the
workflow has not run on GitHub), the Podman target (`make run-podman`; Podman not installed,
only `docker compose ... config` and `make -n` checked), no CSP is shipped (security headers
only), and nginx keeps `access_log off`. The inline-links pin in
`docs/lms/session-handoff.md` remains parked.

## 1. Audit method

- 12 parallel read-only agents, all on `opencode-go/deepseek-v4.1-flash` (DeepSeek V4.1 Flash 1214).
- 67 tracked files graded on six dimensions, 1–10: **S**ecurity, **M**aintainability, **DR**Y, **R**eadability,
  **Ro**bustness, **P**erformance. `-` = not applicable, excluded from the mean; Overall = mean of the rest.
- Calibration: 9–10 only exemplary, 7–8 solid with minor issues, 5–6 notable issues, ≤4 serious.
- Skipped as non-gradable: binaries (jpg, m4a, woff2, ico), `package-lock.json`, `LICENSE`, `OFL.txt`,
  `next-env.d.ts`, `assets/figlet/*.txt`, `assets/textart.txt`.
- Three docs overalls were re-checked and corrected after the batch agents printed them: `overview.md` 8.0,
  `vibe-coding.md` 8.0, `components.md` 7.6.
- The author then spot-checked the highest-impact claims against the source at the same commit (a check of the
  audit, not a second audit); corrections are in §4.4.

## 2. Executive summary

Security is strong: no critical or high security findings in application code. `classifyHref`
(`src/utils/href.ts`), the embed allowlists and iframe sandboxing (`embedUrl.ts`, `gridEmbed.tsx`) and the
clipboard helper are careful and agree with each other. The lowest security scores are in deployment config
(`nginx.conf` 5, `.github/workflows/nextjs.yml` 5): hardening gaps, not holes.

Risk areas, in priority order:

1. **Layout/measurement correctness.** `markdownFlow.tsx` (5.7, the lowest-scoring source file) measures three
   block kinds shorter than it paints them, so blocks overwrite each other; `flowHeight` and `MarkdownFlow`
   disagree on the default gap; long labels can overwrite borders; below 30 columns the card screens go blank.
2. **Docs/data drift.** Four documents describe an Email box on `/socials` that the config has commented out;
   `/coolstuff` is missing from the sitemap; the route and GitHub Pages instructions no longer match the code
   and the workflow.
3. **Hot-path performance.** Memos keyed on the whole `metrics` object recompute on every row count change;
   pretext re-prepares text on every re-wrap; one hover rebuilds the whole rain keep-out mask.
4. **DRY.** Two packing and two wrapping algorithms, URL checks in three places, placement math in four,
   constants copied by hand.
5. **Infra/dev-ops.** No `.dockerignore` behind `COPY . .`; nginx sends no security headers; CI pins mutable
   action tags, runs an end-of-life Node and never sets `NEXT_PUBLIC_SITE_URL`; `npm start` cannot work.
6. **Test probes and docs hygiene.** Two probes advertise checks they do not enforce; the font probe accepts any
   loaded font; `session-handoff.md` is stale, versions have drifted, three components are unlisted.

## 3. Scorecard

| File | Batch | S | M | DR | R | Ro | P | Overall |
|---|---|---|---|---|---|---|---|---|
| src/app/layout.tsx | pages | 8 | 6 | 6 | 9 | 6 | 9 | 7.3 |
| src/app/page.tsx | pages | 8 | 9 | 8 | 9 | 8 | 9 | 8.5 |
| src/app/news/page.tsx | pages | 8 | 9 | 9 | 9 | 8 | 9 | 8.7 |
| src/app/news/[slug]/page.tsx | pages | 8 | 6 | 6 | 7 | 7 | 9 | 7.2 |
| src/app/projects/page.tsx | pages | 8 | 9 | 9 | 9 | 8 | 9 | 8.5 |
| src/app/coolstuff/page.tsx | pages | 8 | 9 | 9 | 9 | 8 | 9 | 8.5 |
| src/app/dotfiles/page.tsx | pages | 8 | 6 | 7 | 9 | 8 | 9 | 7.8 |
| src/app/socials/page.tsx | pages | 8 | 8 | 8 | 9 | 8 | 9 | 8.3 |
| src/app/robots.ts | pages | 8 | 6 | 9 | 7 | 8 | 9 | 7.8 |
| src/app/sitemap.ts | pages | 8 | 6 | 6 | 8 | 6 | 9 | 7.2 |
| src/components/rainScreen/rainScreen.tsx | rain-core | 9 | 8 | 8 | 8 | 7 | 8 | 8.0 |
| src/components/rainScreen/rainGrid.ts | rain-core | - | 9 | 9 | 9 | 8 | 8 | 8.6 |
| src/components/rainScreen/textScreen.tsx | rain-ui | 9 | 8 | 9 | 8 | 7 | 8 | 8.2 |
| src/components/rainScreen/screenControls.tsx | rain-ui | 9 | 7 | 6 | 8 | 6 | 9 | 7.5 |
| src/components/rainScreen/screenBody.tsx | rain-ui | 9 | 9 | 10 | 9 | 9 | 9 | 9.2 |
| src/components/rainScreen/screenTitleContext.ts | rain-ui | - | 9 | 9 | 9 | 8 | 9 | 8.8 |
| src/components/rainScreen/framedCard.tsx | rain-ui | 9 | 7 | 6 | 7 | 6 | 9 | 7.3 |
| src/components/rainScreen/articleBody.tsx | rain-content | 9 | 8 | 8 | 9 | 7 | 8 | 8.2 |
| src/components/rainScreen/newsList.tsx | rain-content | 9 | 8 | 7 | 8 | 7 | 8 | 7.8 |
| src/components/rainScreen/coolProjectsBody.tsx | rain-content | 9 | 7 | 7 | 8 | 6 | 6 | 7.2 |
| src/components/rainScreen/projectsCoolStuffButton.tsx | rain-content | 9 | 8 | 8 | 9 | 8 | 9 | 8.5 |
| src/components/rainScreen/clipboard.ts | rain-content | 9 | 9 | 9 | 9 | 8 | 9 | 8.8 |
| src/components/text/monoGrid.ts | text-core | 10 | 8 | 8 | 9 | 7 | 8 | 8.3 |
| src/components/text/monoSurface.tsx | text-core | 10 | 8 | 7 | 9 | 7 | 9 | 8.3 |
| src/components/text/useRegion.ts | text-core | - | 9 | 10 | 9 | 9 | 9 | 9.2 |
| src/components/text/gridText.tsx | text-core | 10 | 7 | 6 | 8 | 7 | 6 | 7.3 |
| src/utils/href.ts | links-security | 8 | 8 | 6 | 9 | 8 | 9 | 8.0 |
| src/components/text/embedUrl.ts | links-security | 9 | 8 | 7 | 9 | 8 | 9 | 8.3 |
| src/components/text/textButton.tsx | links-security | 9 | 7 | 6 | 8 | 7 | 8 | 7.5 |
| src/components/text/gridEmbed.tsx | links-security | 9 | 8 | 7 | 8 | 7 | 7 | 7.7 |
| src/components/text/markdownGrid.ts | markdown-bigtext | 8 | 7 | 6 | 7 | 5 | 7 | 6.7 |
| src/components/text/markdownFlow.tsx | markdown-bigtext | 9 | 5 | 5 | 7 | 3 | 5 | 5.7 |
| src/components/text/bigText.tsx | markdown-bigtext | 9 | 7 | 8 | 8 | 6 | 7 | 7.5 |
| src/data/siteConfig.ts | data-utils | 9 | 7 | 7 | 6 | 7 | 8 | 7.3 |
| src/data/fonts/gothic.ts | data-utils | 9 | 8 | - | 8 | 8 | 8 | 8.2 |
| src/utils/getImage.tsx | data-utils | 8 | 8 | 9 | 9 | 7 | 8 | 8.2 |
| src/utils/paths.ts | data-utils | 6 | 8 | 8 | 8 | 6 | 8 | 7.3 |
| scripts/lib/browser.mjs | scripts | 9 | 9 | 9 | 9 | 8 | 8 | 8.7 |
| scripts/dump-screen.mjs | scripts | 9 | 8 | 6 | 8 | 8 | 7 | 7.7 |
| scripts/extract-big-font.mjs | scripts | 8 | 8 | 8 | 8 | 7 | 8 | 7.8 |
| scripts/perf.mjs | scripts | 9 | 8 | 8 | 8 | 7 | 8 | 8.0 |
| tests/fonttest.mjs | tests | 8 | 7 | 6 | 8 | 7 | 8 | 7.3 |
| tests/inspect-border.mjs | tests | 8 | 7 | 7 | 7 | 6 | 8 | 7.2 |
| tests/inspect-title.mjs | tests | 8 | 6 | 7 | 7 | 6 | 8 | 7.0 |
| .gitignore | infra-config-styles | 8 | 6 | 4 | 6 | 7 | - | 6.2 |
| Dockerfile | infra-config-styles | 6 | 6 | 5 | 7 | 4 | 5 | 5.5 |
| docker-compose.yaml | infra-config-styles | 7 | 6 | 7 | 6 | 6 | 7 | 6.5 |
| docker-compose-override.yaml | infra-config-styles | 7 | 5 | 4 | 7 | 5 | 7 | 5.8 |
| Makefile | infra-config-styles | - | 6 | 8 | 7 | 5 | - | 6.5 |
| nginx.conf | infra-config-styles | 5 | 7 | 8 | 8 | 6 | 7 | 6.8 |
| .github/workflows/nextjs.yml | infra-config-styles | 5 | 6 | 7 | 8 | 5 | 7 | 6.3 |
| next.config.ts | infra-config-styles | 7 | 8 | 7 | 9 | 8 | 9 | 8.0 |
| eslint.config.mjs | infra-config-styles | - | 8 | 9 | 9 | 7 | - | 8.3 |
| postcss.config.mjs | infra-config-styles | - | 9 | 9 | 9 | 9 | - | 9.0 |
| tsconfig.json | infra-config-styles | - | 8 | 9 | 8 | 8 | 8 | 8.2 |
| package.json | infra-config-styles | 8 | 7 | 8 | 8 | 6 | 9 | 7.7 |
| src/app/globals.css | infra-config-styles | - | 8 | 6 | 8 | 8 | 9 | 7.8 |
| AGENTS.md | docs | 9 | 7 | 6 | 8 | 6 | 9 | 7.5 |
| README.md | docs | 8 | 7 | 7 | 8 | 7 | - | 7.4 |
| docs/architecture/deployment.md | docs | 9 | 7 | 6 | 9 | 7 | - | 7.6 |
| docs/architecture/overview.md | docs | 9 | 8 | 6 | 9 | 8 | - | 8.0 |
| docs/dev-guidelines/site-configurator.md | docs | 9 | 6 | 7 | 9 | 8 | - | 7.8 |
| docs/dev-guidelines/vibe-coding.md | docs | 9 | 8 | 6 | 9 | 8 | - | 8.0 |
| docs/lms/components.md | docs | 9 | 8 | 6 | 8 | 7 | - | 7.6 |
| docs/lms/content-delivery.md | docs | 9 | 6 | 6 | 9 | 5 | - | 7.0 |
| docs/lms/markdown-rendering.md | docs | 9 | 8 | 7 | 9 | 8 | - | 8.2 |
| docs/lms/session-handoff.md | docs | 8 | 5 | 8 | 8 | 5 | - | 6.8 |

Area averages: pages 8.0 · rain-core 8.3 · rain-ui 8.2 · rain-content 8.1 · text-core 8.3 · links-security 7.9 ·
markdown-bigtext 6.6 · data-utils 7.8 · scripts 8.1 · tests 7.2 · infra-config-styles 7.1 · docs 7.6 · **all 67: 7.7**.

Lowest: `Dockerfile` 5.5, `markdownFlow.tsx` 5.7, `docker-compose-override.yaml` 5.8, `.gitignore` 6.2,
`.github/workflows/nextjs.yml` 6.3, `docker-compose.yaml` and `Makefile` 6.5, `markdownGrid.ts` 6.7, `nginx.conf`
and `session-handoff.md` 6.8, `inspect-title.mjs` and `content-delivery.md` 7.0. Highest: `screenBody.tsx` and
`useRegion.ts` 9.2, `postcss.config.mjs` 9.0, `clipboard.ts` and `screenTitleContext.ts` 8.8, `browser.mjs` 8.7,
`rainGrid.ts` 8.6. Every High finding sits in the two weakest batches (`markdown-bigtext`,
`infra-config-styles`); the core surface (`rainGrid.ts`, `monoSurface.tsx`, `useRegion.ts`) is sound.

## 4. Findings by priority

Line numbers refer to `ae1d6a0`. High, Medium and the key Low items are listed; per-file nits stay in the raw
findings. Paths under `src/components/` are abbreviated to file names after first mention.

### 4.1 High

- **H1 — Docs and code disagree on the `/socials` Email box.** `src/data/siteConfig.ts:148` has the Email
  `CardLink` push commented out, so `getSocialLinks()` emits URL boxes only. Four documents still describe an
  Email copy box first on the card: `AGENTS.md:22`, `README.md:48`, `docs/lms/components.md:56-57` and
  `docs/lms/content-delivery.md:11-13,24,40`. `socials.email` is set (`siteConfig.ts:63`), so the MENU Email
  control works; only the card box is missing (Q1).
- **H2 — An `#` heading is measured two rows shorter than it paints.** `headingRows`
  (`src/components/text/markdownFlow.tsx:44-48`) returns `size.rows + HEADING_PAD` (11 rows for gothic), but
  `BigText` is rendered with `pad={HEADING_PAD}` (`:182-186`) and registers a rect of `size.rows + pad * 2` —
  13 rows (`bigText.tsx:158-159,189-192`). At the default `gap = 1` the next block starts on the frame's `╚` row.
- **H3 — Wrapped `##`–`####` headings overwrite the next block.** `blockRows` measures every non-h1 heading, and
  the h1 fallback when no glyph font fits, as one row (`markdownFlow.tsx:56`), while `renderBlock` paints
  `wrapLines(block.text, textCols)` (`:193`). The article meta line (`src/components/rainScreen/articleBody.tsx:18`)
  is a `###` heading and is the live case.
- **H4 — `COPY . .` with no `.dockerignore`.** `Dockerfile:43` copies the whole build context into the builder
  after `node_modules` was installed there (`:40`): host `node_modules` with host-platform binaries, `.next`,
  `out`, `.git` and any `.env*`. The runner copies only `out/` (`:82`), so nothing leaks into the served image;
  the cost is bloated, non-reproducible builds.

### 4.2 Medium

**Layout and measurement**
- Code blocks are measured `lines.length + 1` (`markdownFlow.tsx:64`) but a bordered `GridText` paints
  `lines.length + 2` (`gridText.tsx:95`): the next block abuts the frame and `flowHeight` under-reports by one.
- `flowHeight` defaults `gap = 2` (`markdownFlow.tsx:90`) while `MarkdownFlow` defaults `gap = 1` (`:113`); all
  three callers omit `gap` (`articleBody.tsx:41`, `newsList.tsx:90`, `coolProjectsBody.tsx:97`) and over-reserve
  one row per block gap. Visually benign; see §4.4.
- Embed hints are unbounded: `markdownFlow.tsx:262` clamps columns but `:270` passes `embed.rows` unchanged, and
  `hintCells` (`markdownGrid.ts:59-63`) accepts any digit run, so `"40x1200"` reserves a huge matrix and iframe.
- `ringCells` writes its label from column 1 with only matrix-length bounds (`monoGrid.ts:119`), so a label of
  `cols - 3` or more overwrites the top-right `╗`. `GridEmbed` passes an author-supplied title (`gridEmbed.tsx:92`).
- `FramedCard` centers lines with `1 + Math.floor((inner - len) / 2)` (`framedCard.tsx:126-132`): a line wider
  than the interior starts at column ≤ 0 and overwrites the `║` rails, and a long rail label (`:121`) can
  overwrite the top corner. Both card routes pass short lines today; nothing enforces it.
- Below 30 columns `FramedCard` returns `null` (`framedCard.tsx:68-70,231`) while `TextScreen` still hides the
  screen title because a `FramedCard` child is present (`textScreen.tsx:51,104-106`): `/dotfiles` and `/socials`
  paint nothing. Reachable only on a very narrow CSS viewport (a phone at 200 % zoom), but then the screen is blank.
- Latent, no caller today: `BigText` with `anchor="bottom"` ignores `pad` (`bigText.tsx:154`); `GridEmbed` with
  `anchor="bottom"` never calls `reserveFooter` (`gridEmbed.tsx:69-75`).

**Render performance and memo churn**
- Memos depend on the whole `metrics` object and rerun whenever `metrics.rows` changes (MENU opening, canvas
  growing) although they read only width-related fields: `gridText.tsx:84-92` (every paragraph re-wraps into fresh
  arrays), `markdownFlow.tsx:121-124`, `coolProjectsBody.tsx:101-154`. Fresh arrays become new region objects,
  miss the `WeakMap` draw cache and force a base rebuild.
- `wrapParagraph` runs `prepareWithSegments` on every call (`gridText.tsx:40-44`); pretext's guidance is to
  prepare once per text and font and rerun only the layout.
- Hover, focus and press: the non-full `rebuildBase` still calls `g.setBase(cells, mask)`
  (`rainScreen.tsx:332-345`), and `RainGrid.setBase` (`rainGrid.ts:57-70`) zeroes and rescans the whole keep-out
  mask and marks every row dirty — a full-grid recomposition per hover.
- `useMonoMetrics`'s `ResizeObserver` stores a fresh state object on every callback, including the height-only
  growth the canvas causes (`monoGrid.ts:182-190`): one redundant render per growth step. It settles; no loop.
- Default `fonts = [gothic]` literals (`markdownFlow.tsx:90,116`, `textScreen.tsx:82`) get a new identity each
  render, invalidating `fontFor` and `placed` (`markdownFlow.tsx:127-141`).
- Rain lifecycle: `awake.inTab` defaults to `true` (`rainScreen.tsx:143`) and the visibility effect never samples
  `document.hidden` on mount (`:253-267`), so a page loaded in a background tab runs the timer until the first
  `visibilitychange`. Every run of the rain effect rebuilds the burst wave and clears puddles (`:374-383`).
  `step()` runs once before the reduced-motion guard (`:471`), leaving reduced-motion users a frozen frame.
  `reserveFooter` never releases an entry (`:217-222`).

**Docs and data drift**
- `/coolstuff` exists (`src/app/coolstuff/page.tsx`) but is absent from `site.navLinks` (`siteConfig.ts:52-59`);
  `src/app/sitemap.ts:13-15` builds its page list from `navLinks`, so the sitemap omits it, and `AGENTS.md:22`
  says every route is in `navLinks` (Q2).
- `docs/lms/content-delivery.md:22` describes `/projects` and `/coolstuff` as "markdown bodies with image/video
  embeds". `/projects` renders `ScreenBody` plus `ProjectsCoolStuffButton` (`src/app/projects/page.tsx:14-15`);
  `/coolstuff` renders `CoolProjectsBody` with frame embeds (`coolstuff/page.tsx:13`). `CoolProject`/`coolProjects`
  are missing from Sources (`:6-14`).
- The Pages instructions conflict with the workflow: `AGENTS.md:33,48` and `docs/architecture/deployment.md:24-27`
  say `NEXT_PUBLIC_BASE_PATH=/site`, while `.github/workflows/nextjs.yml:58-64` pins `base_path: ""` for a custom
  domain. The workflow never sets `NEXT_PUBLIC_SITE_URL`, so `sitemap.ts:6` and `src/app/layout.tsx:37-39` fall
  back to `https://sp4aceman.github.io`.
- `docs/lms/session-handoff.md:16-19` says the probes hardcode a macOS Chrome path (they accept `CHROME_PATH` and
  Linux candidates, `scripts/lib/browser.mjs:16-35`); `:52-54` says the dotfiles and socials pages are pending,
  and both routes exist.
- `AGENTS.md:10` says Next v16.2.6, `package.json:13` allows `^16.2.6`, the lockfile has 16.4.5. Component lists
  omit `coolProjectsBody.tsx`, `projectsCoolStuffButton.tsx` and `screenTitleContext.ts` (`AGENTS.md` "Text
  components", `components.md:13-16`, `content-delivery.md:26-28`).

**Infra and dev-ops**
- `nginx.conf:37-62` sends no security headers and no `server_tokens off;`. At `:53-54`, `expires 1y` already emits
  `Cache-Control: max-age`, so the `add_header Cache-Control` line yields a duplicate header on `/_next/`. `:23`
  turns `access_log` off; there is no `gzip_vary on`.
- `Dockerfile:5-6` claims dhi.io hardened images; the three `FROM` lines (`:8,34,68`) pull Docker Official Images,
  tag-pinned without a digest. `:9` installs `python3 make g++ git` for a build with no native step. The runner
  has no `HEALTHCHECK`.
- `.github/workflows/nextjs.yml`: six actions pinned by mutable major tags (`:33,52,57,67,81,95`); Node 20
  (`:54`, end of life April 2026) against Node 24 in the Dockerfile and `@types/node ^20`; no lint or typecheck
  before `next build` (`:78-79`); `pages: write` and `id-token: write` granted to the build job too (`:16-19`);
  no `pull_request` trigger.
- `package.json:8` `"start": "next start"` always fails under `output: 'export'`; there is no `engines` or
  `packageManager` field.
- `docker-compose-override.yaml` has a name nothing loads and omits the `/app/.next` anonymous volume of
  `docker-compose.yaml:17`, so Podman dev can write `.next` into the host mount. `Makefile:4` runs
  `docker compose up` without `--build`, keeping a stale dev image.
- `eslint.config.mjs:10` downgrades `no-unused-vars` to `warn`, which is how the unused import at
  `src/app/robots.ts:2` reached `main`.

**Test probes**
- `tests/inspect-border.mjs`: the header (`:5-12`) promises a rain-fills-the-interior check and a
  no-drops-outside-the-grid check; `check()` (`:91-116`) reports `rainInk` but never requires it above zero, and
  nothing tests the second claim.
- `tests/inspect-title.mjs:57-63`: without a fourth argument the wanted title is read from the section's
  `aria-label` and checked against that same label, so the assertion cannot fail; the big-text branch
  (`:100-113`) never compares painted rows with the wanted title; success prints JSON with no PASS line (`:164`).
- `tests/fonttest.mjs:118` only requires that *some* document font is loaded, never the grid's JetBrains Mono.

**Security-adjacent (parity gaps, not exploits)**
- `src/utils/paths.ts:5-18` neutralizes only a leading `//`; backslashes, control or space characters and non-http
  schemes are silently rewritten into root-relative paths instead of rejected, unlike `classifyHref`. Inputs are
  author-controlled today.
- `href.ts:45-48` accepts `mailto://a@b` and percent-encoded CR/LF in the query. Frame embeds allow `allow-popups`
  on third-party pages (`gridEmbed.tsx:144`) without `allow-popups-to-escape-sandbox`; fine for a personal site.

### 4.3 Low (selected)

- `src/app/news/[slug]/page.tsx:42-50` shows visitors a developer instruction ("add entries to `articles` in
  src/data/siteConfig.ts") at a magic `row={17}`, and looks the slug up twice (`:22-24,37`).
  `src/app/dotfiles/page.tsx:15` hardcodes card copy instead of reading `dotfilesScreen`.
- `markdownGrid.ts:154,162,175`: links and images inside headings, list items and quotes paint their raw
  `[label](url)` syntax; only paragraphs run `inlineToText` (`:188,207,215`), contrary to
  `docs/lms/markdown-rendering.md:36`. `wrapLines` (`:224-243`) counts code points while `GridText` re-wraps with
  pretext widths, so CJK or emoji can paint taller than reserved, and an over-long word loses its remainder.
- `framedCard.tsx:242-247`: key and id come from `href ?? label`, so duplicates collide; a `CardLink` with neither
  `href` nor `copy` renders an inert focusable button; `external` is guessed with `!href.startsWith('/')`.
  `screenControls.tsx:54` re-implements the http(s) check, and an empty nav still yields one phantom line
  (`monoSurface.tsx:88`).
- Dead exports, grep-confirmed unused: `isExternalHref` (`href.ts:57`), `isVideoSrc` and `embedSrcFor`
  (`markdownGrid.ts:41,46`); `legacyCopy` is exported but only used internally (`clipboard.ts:9,70`), and
  `clipboard.ts:28` appends its textarea outside the `try` (`:31`).
- `sitemap.ts:18` interpolates the slug without `encodeURIComponent`; the origin fallback is duplicated in
  `layout.tsx:38` and `sitemap.ts:6`. `.gitignore` has duplicate entries and an unexplained `*.spec` (`:49`).
  `globals.css:28-189` mirrors `INK_STEPS = 40` (`monoGrid.ts:43`) by convention only.

### 4.4 Corrections after verification

1. **`coolProjectsBody` embed clamp — narrowed.** The audit rated "an explicit size can make `GridEmbed` render
   nothing while rows stay reserved" medium. `resolveCoolSize` (`coolProjectsBody.tsx:55`) already clamps columns
   to `metrics.cols - 2`, so only the lower bound can fail, and only at `metrics.cols <= 5` — unreachable because
   `flowTextCols` floors at 24. Downgraded to a comment in WP2.
2. **`gap` mismatch — clarified.** The over-reservation is real but visually benign. The visible defects are the
   three block under-counts (H2, H3, code). For a document starting with `#`, the h1 under-count (−2) and the gap
   over-count (+1) cancel inside `flowHeight` (11 + 2 = 13 = the painted rect), which is probably why sibling
   placement never looked wrong. Fix `headingRows` first, then align `gap`, and re-check positions after both.
3. **`/coolstuff` in the MENU — may be intentional.** The audit filed its absence from `navLinks` as a defect;
   `siteConfig.ts:181` calls the page an "easter egg" reached from the `/projects` footer button
   (`projectsCoolStuffButton.tsx:25`). The sitemap and `AGENTS.md` inconsistency stands either way (Q2).
4. The three docs overalls in §3 are the corrected values. Every other spot-checked claim (the Email comment,
   `navLinks`, sitemap, the `markdownFlow.tsx` measurement lines, the `rainScreen.tsx` timer paths, `Dockerfile`,
   `package.json`, `nginx.conf`, `robots.ts:2`, the workflow pins, the probe assertions, the stale
   `session-handoff.md` lines) matched the source.

## 5. Proposed remediation work packages

Effort: S = under an hour, M = a focused session, L = more than one session.

### WP1 — Docs and siteConfig reconciliation (S; depends on Q1–Q3)
- **Goal:** docs, config and the deployed workflow describe the same site.
- **Files:** `src/data/siteConfig.ts`, `src/app/sitemap.ts`, `docs/lms/content-delivery.md`, `docs/lms/components.md`,
  `docs/lms/session-handoff.md`, `README.md`. Replacement text for `docs/architecture/deployment.md` and
  `AGENTS.md` is proposed by the task and applied by the coordinator (§6).
- **Change:** restore the Email `CardLink` at `siteConfig.ts:148` or rewrite the five passages (Q1; restoring is
  recommended — `CardLink.copy`, `FramedCard` and `clipboard.ts` already support it). List `/coolstuff` in the
  sitemap whether or not it is in `navLinks` (an explicit route list, or a `hidden` flag on `NavLink`). Correct the
  two route rows and the Sources list in `content-delivery.md`. Document both Pages targets (custom domain with
  an empty base path via the workflow; project site with `NEXT_PUBLIC_BASE_PATH=/<repo>`) and
  `NEXT_PUBLIC_SITE_URL`. Refresh or delete the stale `session-handoff.md` sections. Add the three missing
  components to the component lists. Replace the pinned version at `AGENTS.md:10` with what `package.json` allows.
- **Acceptance:** `grep -n "Email" README.md docs/lms/*.md AGENTS.md` matches the painted behaviour;
  `out/sitemap.xml` after `npm run build` contains `/coolstuff/`; with the box restored, `node scripts/dump-screen.mjs
  http://localhost:3000/socials /tmp/socials.txt` shows an `EMAIL` box (browser-only).
- **Risk / trade-offs:** low. The restored box copies without the `COPIED` feedback the MENU control has;
  acceptable, or share that feedback through WP4.

### WP2 — Markdown and layout measurement contract (M; no dependency, merge first)
- **Goal:** `blockRows`/`flowHeight` and the painters agree for every block kind, and nothing paints over a
  border or disappears at narrow widths.
- **Files:** `markdownFlow.tsx`, `markdownGrid.ts`, `monoGrid.ts`, `bigText.tsx`, `gridEmbed.tsx`, `framedCard.tsx`,
  `textScreen.tsx`, `coolProjectsBody.tsx`.
- **Change:** export one rect-height helper from `bigText.tsx` and use it in `headingRows` (H2). Measure non-h1
  headings and the h1 fallback as `wrapLines(...).length` (H3). Code blocks: `lines.length + 2`. Default
  `flowHeight`'s `gap` to 1 (or require it) and pass `gap` at the three callers. Bound `hintCells` (minimum 4×3, a
  sane maximum such as 200×60) and clamp `embed.rows` like `embed.cols`. Clip the `ringCells` label to `cols - 3`.
  In `FramedCard`, clip lines and the rail label to the interior. Keep the normal screen title whenever the card
  cannot render (suppress it only when `metrics.cols >= 30`). Stop `flowTextCols` flooring at 24 on a narrower
  screen. Comment the `resolveCoolSize` lower bound (§4.4 item 1).
- **Acceptance:** `npm run lint` and `npm run build` pass. With a temporary local article holding `#`, a long `###`
  and a fenced block (not committed), `node scripts/dump-screen.mjs http://localhost:3000/news/<slug> /tmp/a.txt`
  at 1440 and 390 widths shows a blank row after every `╚` and no glyph on a frame row (browser-only). Dumps of
  `/`, `/projects` and `/coolstuff` before and after differ only in the expected row shifts. `node
  tests/inspect-title.mjs http://localhost:3000/socials 240 Socials` finds a title (browser-only; a real assertion
  once WP6 lands).
- **Risk / trade-offs:** medium — every flowing screen shifts by a few rows and no probe asserts positions yet,
  so keep before/after dumps. Fix H2 before the `gap` change (§4.4 item 2).

### WP3 — Render and memo performance (M; after WP2)
- **Goal:** opening the MENU, growing the canvas or hovering a control no longer recomputes unrelated work, and
  the rain timer honours visibility and reduced motion from the first frame.
- **Files:** `gridText.tsx`, `coolProjectsBody.tsx`, `markdownFlow.tsx` (memo dependencies only), `textScreen.tsx`,
  `rainScreen.tsx`, `rainGrid.ts`, `monoGrid.ts`, `screenControls.tsx`, `projectsCoolStuffButton.tsx`.
- **Change:** depend on scalar fields (`metrics.cols`, `charWidth`, `lineHeight`, `fontStack`) instead of the
  `metrics` object. Hoist `const DEFAULT_FONTS = [gothic]` to module scope. Cache the pretext `prepareWithSegments`
  result per text and font key and rerun only `layoutWithLines`. Add a row-scoped patch for active-state changes
  (`RainGrid` re-stamps only the previous and current active rects and marks those rows dirty; the mask does not
  change on a state change). In `useMonoMetrics`, update state only when `clientWidth` changes. In the visibility
  effect, sample `document.hidden` on mount; rebuild the burst wave only when geometry or mode changes; skip the
  pre-guard `step()` under reduced motion. Let `reserveFooter(id, 0)` release an entry.
- **Acceptance:** `npm run lint` and `npm run build` pass. `dump-screen.mjs` output for all seven routes at 1440
  and 390 is identical before and after (the work is behaviour-preserving). `node scripts/perf.mjs
  http://localhost:3000/ 6` shows no regression in rAF cadence or long frames; hovering MENU bolds and un-bolds
  the label with rain still falling; a tab loaded in the background paints no rain until shown (browser-only).
- **Risk / trade-offs:** medium — this is the invariant-heavy code (`AGENTS.md` "Performance invariants"), so one
  concern per commit keeps a regression bisectable. The patch path adds a little state to `RainGrid`.

### WP4 — Shared helpers and constants (M; after WP3; items 6–7 optional)
- **Goal:** one packing algorithm, one wrapping algorithm, one URL check, one placement helper.
- **Files:** `monoSurface.tsx`, `framedCard.tsx`, `screenControls.tsx`, `gridText.tsx`, `markdownGrid.ts`,
  `textButton.tsx`, `gridEmbed.tsx`, `bigText.tsx`, `href.ts`, `embedUrl.ts`, `paths.ts`.
- **Change, in priority order:** (1) use `classifyHref` for `external` in `screenControls.tsx:54` and
  `framedCard.tsx:247`, and share the control/space check between `href.ts` and `embedUrl.ts`; (2) give `paths.ts`
  the rejection rules of `classifyHref` (reject, never rewrite) and drop the dead exports; (3) share `layoutLines`
  with `FramedCard`'s `packed`, which also charges a phantom `BOX_GAP` to the first box on a wrapped line
  (`framedCard.tsx:103-106`); (4) export `TITLE_TOP = 17` and a `TextButton` row count derived from `padRows`,
  replacing the hand-copied 17 (`screenBody.tsx:11`, `articleBody.tsx:31`, `newsList.tsx:24,81`,
  `framedCard.tsx:51`, `coolProjectsBody.tsx:75`) and 3 (`markdownFlow.tsx:70`, `coolProjectsBody.tsx:23`,
  `newsList.tsx:42`); (5) a `blankCells(rows, cols)` helper for the five allocation sites; (6) a shared `place()`
  for the four `startCol`/`startRow` ternaries and (7) a `wrapLines` that measures with the widths `GridText`
  paints with — the last two only if those files are touched anyway.
- **Acceptance:** identical `dump-screen.mjs` output on all routes at two widths; `npm run lint` and `npm run build`.
- **Risk / trade-offs:** medium — a wide touch that must stay behaviour-preserving; one helper per commit, stop
  after item 5 for the minimum.

### WP5 — Security and infra hardening (M; depends on Q3–Q10)
- **Goal:** the shipped image, server config and CI match what the docs claim.
- **Files:** `nginx.conf`, `.dockerignore` (new), `Dockerfile`, `.github/workflows/nextjs.yml`, `package.json`,
  `Makefile`, `docker-compose.yaml`, `docker-compose-override.yaml`, `eslint.config.mjs`.
- **Change:** nginx — `server_tokens off;`, `X-Content-Type-Options nosniff`, `Referrer-Policy
  strict-origin-when-cross-origin`, `X-Frame-Options DENY`, `gzip_vary on`, and one `Cache-Control` (keep
  `expires`, drop the `add_header`). nginx does not inherit `add_header` into a `location` that defines its own,
  so the `/_next/` block must repeat the headers. A CSP is optional: the grid ships server-rendered inline `style`
  attributes and `/coolstuff` embeds third-party frames, so start with `Content-Security-Policy-Report-Only` and
  check the embed. Docker — add `.dockerignore` (`node_modules`, `.next`, `out`, `.git`, `.env*`, `assets`,
  `tests`, `scripts`, `docs`, `.github`, compose files); make the header comment match the images used; pin by
  digest; drop the unused build toolchain if `npm ci` succeeds without it; add a `HEALTHCHECK`; drop the yarn/pnpm
  branches for an npm-only project. CI — pin actions to commit SHAs with the version in a comment; align Node with
  `engines`; add `npm run lint` and `npx tsc --noEmit` before the build; set `NEXT_PUBLIC_SITE_URL`; move the Pages
  permissions to the deploy job; optionally build on `pull_request`. `package.json` — remove `start` (Q5) and add
  `engines`. Podman — delete the override or rename it `compose.podman.yaml` with a `make run-podman` target that
  passes both files, plus the `/app/.next` volume. `Makefile` — `docker compose up --build`. ESLint — raise
  `no-unused-vars` to `error` once WP7 has removed the dead imports (Q8).
- **Acceptance:** `docker build -t text-screen . && docker run -p 8080:8080 text-screen`, then `curl -sI
  http://localhost:8080/_next/<asset>` shows exactly one `Cache-Control` and the security headers, and `/` shows
  the headers; the `/coolstuff` embed still loads from the container (browser-only); a `workflow_dispatch` run
  from the branch shows green lint and typecheck steps and a sitemap with the intended origin; `npm run lint`
  fails on a deliberately unused import once strictness is on.
- **Risk / trade-offs:** medium — a CSP can break embeds or inline styles (hence Report-Only first); digest pins
  need a refresh habit; the Node bump is validated only by the workflow.

### WP6 — Probe strengthening (S–M; card probe after WP2)
- **Goal:** each probe enforces what its header claims and reports PASS/FAIL consistently.
- **Files:** `tests/inspect-border.mjs`, `tests/inspect-title.mjs`, `tests/fonttest.mjs`, `scripts/lib/browser.mjs`,
  a new `tests/inspect-card.mjs`.
- **Change:** `inspect-border` — require `rainInk > 0` unless the rain preference is `off`, and FAIL with a clear
  message when the resize does not change the column count. `inspect-title` — make the expected title mandatory
  for a verdict, compare the painted title rows against it, print a PASS line and a summary. `fonttest` — require
  the grid font family (the `--font-grid-mono` value) among the loaded fonts, use `waitFrames`, write screenshots
  to `tmpdir()`. `browser.mjs` — check `CHROME_PATH` is a file, add an `http(s)://`-only URL argument helper and a
  shared summary reporter. New `inspect-card` — at 390 px the `/socials` and `/dotfiles` titles are painted in the
  card rail, and a title exists down to 240 px.
- **Acceptance:** every probe prints PASS/FAIL and exits non-zero on failure, including against a deliberately
  broken title (browser-only).
- **Risk / trade-offs:** low.

### WP7 — Minor cleanups (S; no dependency)

`robots.ts:2` unused import (and tidy `:15-16`); visitor-facing empty-state copy and a named row constant in
`news/[slug]/page.tsx`; move the dotfiles card copy into `dotfilesScreen`; delete the dead exports and un-export
`legacyCopy`; move `clipboard.ts:28` inside the `try`; `encodeURIComponent` on the sitemap slug; de-duplicate
`.gitignore` and decide on `*.spec`; `gridEmbed.tsx:113` `sizes` from the box width instead of `100vw`; reject an
empty `src` in `getImage.tsx:11`. Gates: `npm run lint`, `npm run build`. Content nits in `siteConfig.ts`
(whitespace-only description, the `PLACEHOLDER` blurb, mixed GitHub casing) are the owner's and are not scheduled.

### What not to change

- The URL and embed security model: the `classifyHref` allowlist, the `embedUrl.ts` host and ID allowlists with
  canonical rebuilds, the iframe `sandbox`/`allow` attributes, local-only images, and `getPublicPath`/`PublicImage`.
- The single-source-of-truth convention: content stays in `src/data/siteConfig.ts`; no route configurator, nothing
  generated into the tree.
- The canvas performance invariants (`AGENTS.md` "Performance invariants"): the persistent base matrix, the
  `WeakMap` draw cache, microtask-coalesced rebuilds, the single synchronous commit on an active-state change,
  row-scoped dirty tracking, the stable `commit()` snapshot, the geometry effect separate from the timer effect,
  and no `window` reads during render. WP3 changes which rows are marked dirty, never these contracts.
- No new runtime or dev dependencies: no test runner, no CSS-in-JS, no markdown or HTML renderer, no icon set;
  `puppeteer-core` stays `--no-save`. No CSS layout for grid content and no framework change.
- Never weaken, skip or delete a probe to make it pass, and never add `eslint-disable` to silence a new error.
- The rain's look (density, speeds, glyphs); WP3 only changes when it runs.

## 6. Proposed work authorization

No implementation has been authorized yet. This is the split the owner would authorize, one task at a time or in
the stated merge order.

| Task | Branch | Scope (files) | Package | Depends on | Merge order |
|---|---|---|---|---|---|
| T1 | `fix/docs-reconcile` | `siteConfig.ts`, `sitemap.ts`, `content-delivery.md`, `components.md`, `session-handoff.md`, `README.md` | WP1 | Q1, Q2, Q3 | 1 |
| T2 | `fix/markdown-layout` | `markdownFlow.tsx`, `markdownGrid.ts`, `monoGrid.ts`, `bigText.tsx`, `gridEmbed.tsx`, `framedCard.tsx`, `textScreen.tsx`, `coolProjectsBody.tsx` | WP2 | — | 2 |
| T3 | `perf/render-memo` | `gridText.tsx`, `coolProjectsBody.tsx`, `markdownFlow.tsx` (memo deps), `textScreen.tsx`, `rainScreen.tsx`, `rainGrid.ts`, `monoGrid.ts`, `screenControls.tsx`, `projectsCoolStuffButton.tsx` | WP3 | T2 | 3 |
| T4 | `refactor/shared-helpers` | `monoSurface.tsx`, `framedCard.tsx`, `screenControls.tsx`, `gridText.tsx`, `markdownGrid.ts`, `textButton.tsx`, `gridEmbed.tsx`, `bigText.tsx`, `href.ts`, `embedUrl.ts`, `paths.ts` | WP4 | T3 | 4 |
| T5 | `chore/infra-hardening` | `nginx.conf`, `.dockerignore`, `Dockerfile`, `nextjs.yml`, `package.json`, `Makefile`, both compose files, `eslint.config.mjs` | WP5 | Q3–Q10 | independent; 5 or parallel with T2–T4 |
| T6 | `test/probe-strengthening` | `tests/*.mjs`, `scripts/lib/browser.mjs`, new `tests/inspect-card.mjs` | WP6 | T2 (card probe) | 6 |
| T7 | `chore/minor-cleanups` | `robots.ts`, `news/[slug]/page.tsx`, `dotfiles/page.tsx`, `href.ts`, `markdownGrid.ts`, `clipboard.ts`, `sitemap.ts`, `.gitignore`, `gridEmbed.tsx`, `getImage.tsx` | WP7 | — | any time; 7 or folded into T1 |

**Rules for every task**
- One concern per commit, in the repo's existing style (`fix(scope): …`, `chore: …`).
- Gates per commit: `npm run lint` and `npm run build` must pass in a checkout with `node_modules` installed (a
  fresh worktree needs `npm install` first). Browser probes run separately against `npm run dev` on
  `http://localhost:3000/` where a task asks for them.
- Model policy: every spawn states the model it runs on. The default is the audit's flash model
  (`opencode-go/deepseek-v4.1-flash`) unless the owner names another; T2 and T3 touch invariant-heavy code and are
  the natural candidates for a stronger model.
- Hot files: `src/data/siteConfig.ts` takes append-only edits to its arrays and tables plus the single Email
  uncomment, with no reformatting. `AGENTS.md` and `docs/architecture/*` are edited only by the coordinator, after
  merges, from the replacement text a task proposes (`next dev` also rewrites the Next.js block in `AGENTS.md`).
  `rainScreen.tsx`, `rainGrid.ts` and `monoSurface.tsx` are edited only by T3 and T4; `markdownFlow.tsx` by T2,
  then by T3 for memo dependencies only.
- Each task reports files changed, commits, gate results, probe output where applicable, and anything left undone.

**Commits and out-of-scope, per task**
- **T1:** (1) Email line and sitemap route list; (2) `content-delivery.md` and `components.md`; (3)
  `session-handoff.md` and `README.md`; (4) proposed `deployment.md`/`AGENTS.md` text in the report. Out of scope:
  layout code, deciding Q1–Q3.
- **T2:** (1) heading and code heights plus the shared rect helper; (2) `flowHeight` gap and its callers; (3) embed
  hint bounds and the `ringCells` label clip; (4) `FramedCard` clipping and the narrow-width title; (5)
  `flowTextCols` floor. Gates add dumps at two widths and `inspect-title` at 240 px. Out of scope: memo
  dependencies (T3), helper extraction (T4).
- **T3:** (1) scalar memo dependencies and `DEFAULT_FONTS`; (2) pretext prepare cache; (3) active-state row patch;
  (4) `ResizeObserver` width guard; (5) visibility, burst and reduced motion; (6) footer release. Gates add
  identical dumps and a `perf.mjs` before/after. Out of scope: any change to painted output.
- **T4:** one commit per numbered item in WP4. Out of scope: behaviour changes.
- **T5:** (1) `.dockerignore` and Dockerfile; (2) nginx headers and cache fix; (3) workflow pins, Node, env,
  lint/typecheck, permissions; (4) `package.json`, `Makefile`, compose files; (5) ESLint strictness, after T7.
  Gates add `docker build` plus `curl -I` and a `workflow_dispatch` run. Out of scope: application code; an
  enforcing CSP.
- **T6:** (1) `browser.mjs` helpers; (2) `inspect-border`; (3) `inspect-title`; (4) `fonttest`; (5) `inspect-card`.
  Each probe runs against a passing and a deliberately failing page. Out of scope: site code; a unit-test runner.
- **T7:** one commit per concern. Out of scope: content decisions, infra files.

## 7. Risks and open questions for the owner

- **Q1 — `/socials` Email box.** Restore `siteConfig.ts:148`, or change the four documents? Restoring is
  recommended: one line, and the support already exists.
- **Q2 — `/coolstuff` in the MENU.** Keep it an unlisted page reached from `/projects` (then only the sitemap and
  `AGENTS.md` change), or add it to `navLinks`?
- **Q3 — Canonical deployment target.** The workflow serves `sp4aceman.com` from the site root; the docs describe
  a `/site` project page. Which is primary, what should `NEXT_PUBLIC_SITE_URL` be in the workflow, and is the
  custom domain configured in the Pages settings (no `public/CNAME` is committed)?
- **Q4 — Node version.** Dockerfile 24, CI 20 (end of life), `@types/node ^20`. Align on one major — 24 to match
  the Dockerfile, or 22 LTS for both — and set `engines`.
- **Q5 — `npm start`.** Remove it (it cannot work under `output: 'export'`), or replace it with a static file
  server, which would be a new dependency?
- **Q6 — Unit tests.** Stay with the browser probes (recommended at this size; no new dependencies), or add a
  runner for the pure modules (`href.ts`, `embedUrl.ts`, `markdownGrid.ts`)? Those use `@/` path aliases, which
  Node's built-in runner does not resolve, so a runner means a dev dependency.
- **Q7 — `.dockerignore`.** Add one? Recommended; the dev container bind-mounts the repo, so dev is unaffected.
- **Q8 — `no-unused-vars` as an error.** Recommended once T7 has removed the dead imports.
- **Q9 — Base images and CSP.** Docker Official Images with digest pins (what the Dockerfile really uses) or the
  hardened images its header claims? Ship a CSP, or only the fixed headers?
- **Q10 — Logging.** Keep `access_log off`, or log to stdout for the self-hosted image?
- **Risks.** WP2 shifts content on every flowing screen and no probe asserts positions yet (T6 closes that; keep
  before/after dumps meanwhile). WP3 touches the performance invariants (one concern per commit, identical-dump
  checks). A CSP can break the `/coolstuff` embed or the grid's inline styles (Report-Only first). The workflow
  change is validated only by running the workflow, so merge it after a green `workflow_dispatch` run.

## 8. Verification notes

**Only checkable in a real browser or device**
- Visual layout at narrow widths and high zoom: the card screens' title, prose longer than the column, wrapped
  headings.
- The mobile title handoff: `useMobileLayout` starts `false` and flips after mount, so a phone can paint the
  desktop title for one commit (already listed in `components.md`).
- Reduced motion (no frozen first frame after WP3; the rain toggle still repaints); the clipboard flows across
  browsers and permission prompts (async API, textarea fallback, `COPIED` label, `aria-live` announcement); embed
  playback under the final nginx headers and any CSP; rain feel (hover latency, no burst reset on resize or tab
  switch, no timer in a background tab, the `localStorage` preference following across tabs); the glyph advance
  ratios `fonttest.mjs` measures on a device without JetBrains Mono installed.

**Statically checkable**
- `npm run lint`, `npm run build`; the contents of `out/sitemap.xml` and `out/robots.txt`.
- Every docs-versus-config claim, by grep (the Email box, `navLinks`, route descriptions).
- The `blockRows` arithmetic for a sample document by hand, against the rect heights the producers register.
- Docker: build context and image contents (no `.git` or host `node_modules`), `curl -I` headers, `HEALTHCHECK`
  status. CI: action SHA pins, Node version, env vars, permissions, step order.
- `package.json` scripts and `engines`; dead exports and unused imports by grep; `.gitignore` duplicates.
