# Deployment

`next.config.ts` sets `output: 'export'`, so every deploy target is a static tree — there is no
Node server in production and no Server Actions or route handlers to host.

Local builds require Node.js `>=24` (`engines.node` in `package.json`); there is no `npm start` —
the export is served as static files.

## 1. Docker (self-hosting)
Three stages in `Dockerfile`: `dependencies` → `builder` (`npm run build`, emitting `out/`) →
`runner` (unprivileged nginx serving `out/` on **8080**, config in `nginx.conf`). The image uses
Docker Official Images pinned by tag and digest (`node:24-alpine3.22`, `nginx:1.28.0-alpine3.21`),
Node.js `>=24`, npm only, and a `.dockerignore` that filters the build context to the
Dockerfile/nginx config/package files/configs/`src`/`public`. The runner has a `HEALTHCHECK` on
`http://127.0.0.1:8080/`.

```bash
docker build -t text-screen .
docker run --rm -p 8080:8080 text-screen
```

`nginx.conf` sets `server_tokens off`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` and
`Permissions-Policy: camera=(), microphone=(), geolocation=()` (repeated in the `/_next/` location
because nginx does not inherit `add_header` into a location with its own), caches `/_next/` for
one year with a single `Cache-Control: max-age=31536000` via `expires 1y`, enables `gzip_vary on`,
and keeps `access_log off` (errors to stderr). No CSP is shipped.

`docker-compose.yaml` is the **dev** service only (`npm run dev`, port 3000) and mounts
`node_modules`/`.next` as anonymous volumes. `make run` builds and starts it (`docker compose up
--build`); recreate volumes after dependency or CSS changes:

```bash
make down   # docker compose down -v
make run    # docker compose up --build
```

Podman uses the override in `compose.podman.yaml` (`userns_mode: keep-id`, `:z`, anonymous
`/app/node_modules` + `/app/.next`): `make run-podman` runs `podman compose -f docker-compose.yaml
-f compose.podman.yaml up --build`.

## 2. GitHub Pages
`npm run build` produces `out/`. Publish it with the Pages action. The canonical target is the
custom domain `https://sp4aceman.com` at the site root: the workflow sets `base_path: ""` so
`basePath` stays empty, and its build step sets `NEXT_PUBLIC_SITE_URL=https://sp4aceman.com` so
the sitemap and `metadataBase` use that origin. It uses Node 24, pins actions to full commit SHAs
with version comments, and runs `npm run lint`, `npx tsc --noEmit` and `npm run build` on pushes
to `main`, `workflow_dispatch` and `pull_request` (PR runs validate without uploading or
deploying; only `main`/manual runs deploy, with `pages: write` + `id-token: write` granted to the
deploy job and `pages` concurrency). This workflow has not yet been exercised by a real GitHub
Actions run. Public asset paths such as `/image3.jpg` (from `public/image3.jpg`) resolve at the
root through `getPublicPath()`/`PublicImage`.
The alternative is a project site under `/<repo>`: set `NEXT_PUBLIC_BASE_PATH=/site` (or
`/<repo>`) plus `NEXT_PUBLIC_SITE_URL=https://<user>.github.io` at build time, and the same
paths prefix under the subdirectory. `getPublicPath()` passes only validated absolute
`http(s)://` URLs through, prefixes root-relative and relative paths with `basePath` (stripping
trailing slashes from `NEXT_PUBLIC_BASE_PATH`), and rejects unsafe inputs — empty strings,
backslashes, control/space characters, protocol-relative `//` paths and non-http(s) schemes —
as `''` instead of rewriting them; `PublicImage` renders `null` for a rejected path.
Markdown/embed images must be local root-relative paths (`/path`, never `//` or a remote URL),
so they pick up `basePath` through `PublicImage`. `trailingSlash: true` means page URLs end in
`/`, which is what the sitemap emits for every route (including the unlisted `/coolstuff`) and
what `TextButton` normalizes internal root-relative hrefs to (`http(s)`/`mailto` hrefs are left
untouched; unsafe hrefs render as non-navigable text).

## 3. Vercel or any static host
Point it at `out/` (or let the framework preset run the same build). Dynamic features are
unavailable by design; the only runtime dependency is the browser.

## Not searchable
`out/robots.txt` disallows every path and every page carries
`<meta name="robots" content="noindex, nofollow">` (set once in
`src/app/layout.tsx`). `out/sitemap.xml` is still generated for bookkeeping, but
`robots.txt` deliberately does not advertise it.

## Environment variables
- `NEXT_PUBLIC_BASE_PATH` — subdirectory the export is served from; leave unset/empty for the
  custom-domain root, or set it to `/<repo>` (e.g. `/site`) for a GitHub Pages project site. It
  is also what the sitemap URLs are built from.
- `NEXT_PUBLIC_SITE_URL` — origin for `sitemap.xml` and `metadataBase` (e.g.
  `https://sp4aceman.com`; the Pages workflow sets it). Both `src/app/sitemap.ts` and
  `src/app/layout.tsx` fall back to `https://sp4aceman.github.io` when it is unset; the sitemap
  joins that origin with `NEXT_PUBLIC_BASE_PATH` and strips a trailing slash.
Nothing else is required, and no secrets belong in this project: `next.config.ts` sets
`images.unoptimized` because the export cannot use the Next image optimizer.
