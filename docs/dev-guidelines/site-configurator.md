# Site Configurator tool (branch: `configurator-tool`)

A Python/Textual TUI that edits `src/data/siteConfig.ts` in place instead of hand-editing
it. It lives at `tools/configurator/` on branch `configurator-tool` (pushed to origin) and
is **not** part of the Next.js build — no site dependency, nothing ships with `out/`.

Run it: `cd tools/configurator && ./build.sh && ./cfg` (creates a venv, installs pinned
`textual==8.2.8`, writes a `cfg` launcher; `./cfg /path/to/site` targets another checkout).

## What it edits

| Tab | Writes |
|---|---|
| Identity | `site` scalars (`name`, `tagline`, `description`) and every `socials` field |
| Screens | each `*Screen` export (title + markdown blurb), `site.navLinks` rows (edit/move/remove), **+ Add page** = new `<camel>Screen` export + nav link + scaffolded `src/app/<slug>/page.tsx` |
| Articles | the `articles` array (slug, ISO date, summary, body blocks). News routes need no files — `generateStaticParams` prerenders them from the config |

Keys: `1`/`2`/`3` switch tabs, `Ctrl-L` the status log, `Ctrl-Q` quit.

## How it stays safe

- **Parse models, then splice bytes.** The file is parsed by a string-aware brace/bracket
  scanner (ported from the older `websiteconfigurator` project). On save, only export
  blocks whose model actually changed are re-rendered; everything else — header comments,
  `interface`s, `getNewsItems`, blank lines — stays byte-for-byte identical. A no-edit
  save is provably a no-op (unit-tested against the real file).
- **No second source of truth.** There is no `builder_config.json`; the TS file is the
  state. Unknown values (template literals, expression refs like `site.tagline`) round-trip
  verbatim as `Raw` and only become literal strings if that line is edited.
- **`satisfies` suffixes survive**: member tails (`satisfies NavLink[]`) are recorded per
  block and re-emitted after the value.
- **Ownership markers.** Scaffolded `page.tsx` files carry an `AUTO-GENERATED FILE` header;
  only files with that marker can be overwritten or deleted by the tool. Hand-written
  routes are untouchable. Removing a screen also removes its nav entry only via the UI,
  never implicitly.
- **Atomic writes** (temp + `os.replace`); an export block it cannot recognise makes it
  refuse instead of guessing.

## Layout

```
tools/configurator/
  builderScript/
    main.py                 # Textual app: buttons -> state edits -> persist
    site_config_io.py       # the parser/serializer — the core of the tool
    site_state.py           # validated edits (nav, add/remove page, article CRUD)
    route_scaffold.py       # standard page.tsx template + marker-guarded create/delete
    IdentityTab.py ScreenEditor.py ArticleEditor.py
    slugs.py theme.py textual_log_handler.py
  tests/                    # stdlib unittest; 40 tests incl. a headless TUI pilot
  build.sh requirements.txt cfg .gitignore README.md
```

## Merging / verifying

The tool is self-contained under `tools/configurator/`, so merging
`configurator-tool` into `main` adds only that directory. Verify with:

```bash
cd tools/configurator && ./build.sh
./venv/bin/python -m unittest discover -s tests   # all green, incl. real-file round-trip
```

Caveats: `cfg` + `venv/` are generated, not committed; the venv must be rebuilt per
machine. It reads the working tree at start — save any open `siteConfig.ts` buffer in
your editor before using it, or the editor save will clobber the tool's writes.
