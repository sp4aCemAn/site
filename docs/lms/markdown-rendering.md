# Markdown → painted regions

The screens on this site are one measured monospace character grid, so markdown is
treated as **layout input**, not as markup to render. `src/components/text/markdownGrid.ts`
turns a document into blocks, `markdownFlow.tsx` measures them into rows and paints
each one with the existing region components.

## Why the parser is ours

- **One grid, one source of truth.** A paragraph becomes a `GridText` region, a lone
  image becomes a `GridEmbed`, a lone link becomes a `TextButton`. Every block already
  has to become a cell rect to coexist with the rain, so HTML is an intermediate format
  nobody consumes.
- **No dependencies.** The site's only rendering dependency is
  [@chenglou/pretext](https://github.com/chenglou/pretext), which does the measurement.
  A markdown AST library would be a second layout engine.
- **Measuring is exact, so the flow needs no iteration.** `flowHeight()` (and its
  module-private `blockRows()` in `markdownFlow.tsx`) computes a document's height in cells
  as arithmetic, which lets a heading flow, a news list and a nav row place themselves in
  one pass without `useState` ping-pong.

## Supported grammar

| input                                        | block     | painted as                                                                            |
| -------------------------------------------- | --------- | ------------------------------------------------------------------------------------- |
| `#`                                          | heading 1 | `BigText` in the first glyph font that fits (see fonts below)                         |
| `##` `###` `####`                            | heading   | `GridText` bold, opacity 1 / 0.75 / 0.6                                               |
| blank-line separated text                    | paragraph | `GridText`, opacity 0.85                                                              |
| `- ` / `* ` / `+ ` / `1. ` / `1) `           | list      | `GridText`, `· ` or `1. ` markers, 2-space indent, indented continuation lines append |
| `> `                                         | quote     | `GridText`, each painted line prefixed `│ `                                           |
| ` ``` ` fences                               | code      | `GridText border label="code"`, tabs → 2 spaces; long lines wrap or clip to the column width |
| `![alt](src)`, `![alt](src "40x12")`         | image     | `GridEmbed`, default 40×12 cells, hint is **cells W×H**; `src` must be a safe local `/path` (see below), otherwise painted as text |
| `[label](youtube/vimeo url)` on its own line | video     | `GridEmbed`, default 46×13 (16:9 at a ~0.5 cell ratio); only allowlisted https hosts with valid IDs (or a bare 11-char YouTube ID), otherwise falls through to the link/image rules |
| `[label](/img.jpg)` on its own line          | image     | `GridEmbed` when `src` is a safe local path whose extension (before `?`/`#`) is png/jpg/jpeg/gif/webp/avif/svg; otherwise a link |
| `[label](href)` on its own line              | link      | `TextButton` box for safe hrefs: internal via `Link`, `http(s)` external `target=_blank`, `mailto` via `<a>`; unsafe hrefs fall back to paragraph text |
| `[label](url)` inside prose                  | inline    | internal → `label`; external → `label → host`; mailto → `label → address`; unsafe → `label` |

Content arrays are joined with a blank line, so **one array element is one block**: a
list or a fenced block has to be a single string with `\n` inside it, or each line becomes
its own block.

Not handled, by design: tables, raw HTML, reference-style links and horizontal rules are
painted literally as paragraph text; lists nested past one level are flattened into sibling
items at one level (indentation is ignored for list markers); images inside paragraphs are
reduced to their alt text, since only a standalone image/embed line becomes a `GridEmbed`;
unsafe or remote-image standalone figures/links fall back to literal paragraph text instead of
becoming controls or embeds. A page never breaks — unsupported or rejected syntax just looks
literal.

## URL and embed safety

Validation lives in two shared modules, so markdown, `TextButton` and `GridEmbed` agree on
what is allowed:

- **Links — `src/utils/href.ts` (`classifyHref`)**: trimmed input is rejected if empty or if it
  contains control/space characters or a backslash. Allowed: `http://`/`https://` URLs
  (case-insensitive scheme, valid URL with a hostname and no embedded credentials), `mailto:`
  with one basic `local@domain` address, and single-slash root-relative paths (`/...`, never
  `//`). `javascript:`, `data:`, `vbscript:`, `ftp:`, protocol-relative `//host`, bare relative
  paths and credentials are `unsafe`. `TextButton` paints an unsafe href as a non-navigable
  `<span>`; `markdownGrid` drops unsafe standalone links to paragraph text and `inlineToText`
  reduces inline links to their label (images to alt text).
- **Videos — `src/components/text/embedUrl.ts` (`parseVideoEmbed`)**: external URLs must be
  `https://`, with no port, credentials, control/space characters or backslashes. Hosts are
  exact-matched (case-insensitive): YouTube `youtube.com`, `www.youtube.com`,
  `m.youtube.com`, `youtu.be`, `www.youtu.be`, `youtube-nocookie.com`,
  `www.youtube-nocookie.com` and Vimeo `vimeo.com`, `www.vimeo.com`, `player.vimeo.com`.
  YouTube IDs must match `[A-Za-z0-9_-]{11}` (from `youtu.be/<id>`, `watch?v=`, `/embed/`,
  `/shorts/` or `/live/`); Vimeo IDs must be 1–12 digits (`vimeo.com/<id>`, `/video/<id>`,
  `player.vimeo.com/video/<id>`). The embed URL is rebuilt canonically as
  `https://www.youtube-nocookie.com/embed/<id>` or `https://player.vimeo.com/video/<id>`. A
  bare 11-character YouTube ID is accepted everywhere as a video source (no scheme involved).
- **Images — `embedUrl.ts` (`isSafeImageSrc`, `hasImageExtension`)**: only local single-slash
  root-relative paths (`/path`) are accepted; `//`, `data:`, remote URLs, backslashes and
  control/space characters are rejected. `hasImageExtension` checks only the path component
  before `?`/`#` against `png|jpe?g|gif|webp|avif|svg`. Images render through
  `PublicImage`/`getPublicPath`, so the GitHub Pages basePath is applied.
- **Frames and iframe sandboxing — `embedUrl.ts` (`resolveEmbed`) + `gridEmbed.tsx`**: unknown
  URLs fall back to a `frame` embed only when they are valid `https://` URLs; anything else
  resolves to `null` and `GridEmbed` renders no region or overlay. Video iframes use
  `sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"`,
  `allow="encrypted-media; picture-in-picture; fullscreen"`, `allowFullScreen`,
  `loading="lazy"` and `referrerPolicy="strict-origin-when-cross-origin"`. Frame iframes use
  only `sandbox="allow-scripts allow-popups"` (no `allow-same-origin`, no `allow` list, no
  fullscreen), keeping unknown pages in an opaque origin.

Note this is stricter than the old `getSafeSrc()` described below: remote images and `http://`
embeds are no longer accepted, and video hosts/IDs are allowlisted rather than regex-matched.

## Two known limits, and the way past them

1. **Emphasis is whole-block only.** There is no inline emphasis parser, so
   `**bold**`/`*em*` markers are left in the text literally; a line is painted in one
   style because `GridText` writes one cell-run per style. Partial-run styling needs
   `GridText` to accept runs (`{ text, bold, opacity }[]`) instead of lines, then
   `wrapLines` has to carry style through the wrap. That is the single change that
   unlocks inline bold, italic and links that stay clickable.
2. **One glyph font ships today.** `gothic` is 9 rows tall and needs ~70 columns for a
   page title, so narrow screens fall back to plain bold text. The picker is already
   wired for a family of sizes — `TextScreen`/`MarkdownFlow` take `fonts: BigFont[]`
   and use the first that fits — so adding a smaller companion (for example
   `ghost.ts`) starts with a new data file:

   ```bash
   npm install --no-save figlet
   node scripts/extract-big-font.mjs "Ghost" src/data/fonts/ghost.ts
   ```

   Then import the generated `BigFont` and add it after `gothic` in the `fonts`
   defaults in `src/components/rainScreen/textScreen.tsx` and
   `src/components/text/markdownFlow.tsx` (or pass a `fonts` prop); a new file alone is
   not enough.

## The route not taken: react-markdown + typography

An earlier `src/components/text/mdfield.tsx` rendered article bodies as HTML with
`react-markdown` inside Tailwind's `prose prose-invert`. Its semantics are worth
keeping in mind because they are what the table above reproduces:

- `getSafeSrc()` allowed `https://…` and root-relative paths, and routed anything else
  through `getPublicPath()` so images survived a GitHub Pages basePath. The grid flow's
  equivalents are `isSafeImageSrc`/`resolveEmbed` (stricter: local root-relative images only)
  and `PublicImage`/`getPublicPath`; link safety comes from `href.ts`.
- `getYouTubeId()` matched `youtu.be/`, `watch?v=`, `/embed/`, `/shorts/` and `&v=`,
  accepted only an 11-character id, and turned `[anything](that-url)` into a
  `youtube.com/embed/<id>` iframe — a link doubling as an embed. The grid flow keeps the
  validated-ID/canonical-URL idea in `parseVideoEmbed` but allowlists hosts and only treats a
  solo line as a video embed when it actually matches.
- Links ending in `.jpg|.png|.webp|.svg` were swapped for an `<Image>`, so
  `[some alt text](image.jpg)` was valid "markdown" for a figure. Today a solo `[label](/img.jpg)`
  becomes an image embed only for a safe local path with a known image extension; `![alt](src)`
  is the explicit figure form.

Keeping that path buys real HTML output — useful for an RSS/print view, for search
engines crawling text in the document, and for free support of tables/nesting. It
costs a second rendering system: `react-markdown` (~50 kB of deps) plus
`@tailwindcss/typography`, and every body would need an HTML cascade that fights the
grid's aesthetics. Both packages were removed when the grid flow landed; if we ever
want the HTML view back, the honest shape is a _separate_ route (e.g. `/news/[slug].html`
or a print stylesheet) rather than two renderers on one page.
