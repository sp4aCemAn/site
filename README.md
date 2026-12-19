# Text Screen

My personal site, basically everything is rendered with text lol wanted to play with [pretext](https://github.com/chenglou/pretext). Pretty dope library

## Quickstart

Requires Node.js 24 or newer (`engines.node` in `package.json`).

```bash
npm install
npm run dev        # http://localhost:3000
```

Lint: `npm run lint` (unused vars are errors).
Docker dev: `make run` (`docker compose up --build`; `make down` stops it and drops the
`node_modules`/`.next` volumes). Podman dev: `make run-podman` (`compose.podman.yaml`).
Static export: `npm run build` → `out/` (there is no `npm start`; serve `out/` with any static
host or the Docker image). Static image: `docker build -t text-screen . && docker run --rm
-p 8080:8080 text-screen` (nginx on 8080 with a `/` healthcheck).
Dev-only Chrome probes (not site dependencies; `CHROME_PATH` can point at Chrome/Chromium):
`npm install --no-save puppeteer-core`, then `node scripts/perf.mjs [url] [throttle]` /
`node scripts/dump-screen.mjs [url] [out.txt]` / `node tests/fonttest.mjs [url]` /
`node tests/inspect-border.mjs [url]` / `node tests/inspect-card.mjs [url]` /
`node tests/inspect-title.mjs [url] [width] <expectedTitle>` — see
[vibe coding](docs/dev-guidelines/vibe-coding.md).

More in [AGENTS.md](AGENTS.md) and the docs: [overview](docs/architecture/overview.md),
[components](docs/lms/components.md), [markdown](docs/lms/markdown-rendering.md),
[content delivery](docs/lms/content-delivery.md), [deployment](docs/architecture/deployment.md),
[vibe coding](docs/dev-guidelines/vibe-coding.md).

## Tools used

- [pretext](https://github.com/chenglou/pretext) — the text measurement library this whole site is
  built on: it decides how many columns fit and how every block wraps
- [Next.js](https://nextjs.org) + React + TypeScript, exported to static files
- [Tailwind CSS](https://tailwindcss.com) v4 — theme tokens, the ink classes and a few host/overlay utilities (grid content is not CSS-laid out)
- [FIGlet](http://www.figlet.org) `Gothic` — the big-letter font; `assets/figlet/` holds the samples
- Docker (or Podman via `make run-podman`) — reproducible dev environment

## Personal config

- Editor:
  [Neovim](https://neovim.io),
  [nvim config](https://github.com/sp4acemanwork/nvimConfig),
  [nvimterminals](https://github.com/sp4aCemAn/nvimterminals),
  [nvimcp](https://github.com/sp4aCemAn/nvimcp), and
  [opencode](https://opencode.ai)

## Screens

`/` · `/news` · `/news/[slug]` · `/projects` · `/coolstuff` (unlisted, reached from `/projects`) · `/dotfiles` · `/socials`

`MENU` opens the nav (with an Email copy control before `socials` when `socials.email` is set) and
the `RAIN ON` / `RAIN OFF` toggle, so a closed screen shows nothing but `MENU`. Clicking Email
copies the address, flashes `COPIED` for a moment, and announces the copy to assistive tech; the
Email copy control lives in the MENU only, so the `/socials` card lists the non-empty social URL
boxes and has no Email box. The controls are real links and buttons with
their chrome removed — hovering or tabbing to one just makes its label and box bold.
