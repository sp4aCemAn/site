# Deployment

`next.config.ts` sets `output: 'export'`, so every deploy target is a static tree — there is no
Node server in production and no Server Actions or route handlers to host.

## 1. Docker (self-hosting)
Three stages in `Dockerfile`: `dependencies` → `builder` (`npm run build`, emitting `out/`) →
`runner` (nginx serving `out/` on **8080**, config in `nginx.conf`).

```bash
docker build -t text-screen .
docker run --rm -p 8080:8080 text-screen
```

`docker-compose.yaml` is the **dev** service only (`npm run dev`, port 3000) and mounts
`node_modules`/`.next` as anonymous volumes. After dependency or CSS changes, recreate them:

```bash
make down   # docker compose down -v
make run    # docker compose up
```

## 2. GitHub Pages
`npm run build` produces `out/`. Publish it with the Pages action. The canonical target is the
custom domain `https://sp4aceman.com` at the site root: the workflow sets `base_path: ""` so
`basePath` stays empty, and the build should set `NEXT_PUBLIC_SITE_URL=https://sp4aceman.com`
for the sitemap and `metadataBase` (the workflow does not set it yet; until it does, both fall
back to `https://sp4aceman.github.io`). Public asset paths such as `/image3.jpg` (from
`public/image3.jpg`) resolve at the root through `getPublicPath()`/`PublicImage`.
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
  `https://sp4aceman.com`). Both `src/app/sitemap.ts` and `src/app/layout.tsx` fall back to
  `https://sp4aceman.github.io` when it is unset; the sitemap joins that origin with
  `NEXT_PUBLIC_BASE_PATH` and strips a trailing slash.
Nothing else is required, and no secrets belong in this project: `next.config.ts` sets
`images.unoptimized` because the export cannot use the Next image optimizer.
