# Content Delivery

Content is data, screens are functions of that data, and nothing is generated into the tree.

## Sources
- `src/data/siteConfig.ts` — `site` (name, tagline, description, `navLinks`), `socials`
  (including optional `email`), `dotfilesLinks`, `CardLink` (`{ label, href?, copy? }`), one
  `ScreenContent` per screen (`homeScreen`, `newsScreen`,
  `projectsScreen`, `coolStuffScreen`, `dotfilesScreen`, `socialsScreen`; each has `title`,
  optional Markdown `blurb` and optional card `lines` — `dotfilesScreen.lines` is the dotfiles
  card copy), `articles:
  Article[]`, `CoolProject` + `coolProjects: CoolProject[]` (title, blurb, `url`, optional
  `size`, `credit` and `repo` for the `/coolstuff` projects), `getNewsItems()` (maps
  `articles` to `{ label: "date · title", href: "/news/<slug>", summary }` boxes in array
  order) and `getSocialLinks()` (builds the `/socials` card's boxes from `socials`: one link
  box per non-empty social URL; empty fields are skipped. `socials.email` is not a card box:
  the Email copy control lives in the MENU).
- `src/data/fonts/` — glyph block arrays (`BigFont`) used for headings.

## Routes
| route | source | notes |
| --- | --- | --- |
| `/` | `site` + `homeScreen` | wordmark title, intro flow via `ScreenBody` |
| `/news` | `newsScreen` + `getNewsItems()` | one box per article, summary beneath (`newsList`) |
| `/news/[slug]` | `articles` | `generateStaticParams`, `dynamicParams = false`: every post is prerendered by `npm run build` and unknown slugs 404. If `articles` is empty, `generateStaticParams` emits the `EMPTY_SLUG = "unpublished"` placeholder so the static export still builds; that page renders a "Nothing is published yet" note. |
| `/projects` | `projectsScreen` via `ScreenBody` + `ProjectsCoolStuffButton` | markdown body (prose and link boxes); the bottom-anchored `COOL STUFF` button links to `/coolstuff/` |
| `/coolstuff` | `coolStuffScreen` + `coolProjects` via `CoolProjectsBody` | unlisted in the MENU (reached from the Projects page footer button): intro flow, then per live project a title, blurb, live frame embed (`GridEmbed`, kind `frame`) and optional credit/repo `TextButton`s; projects with an empty or rejected URL are skipped |
| `/dotfiles` | `dotfilesScreen` (title + `lines`) + `dotfilesLinks` | centered `FramedCard`: card lines from config, one `╔═╗` box per config repo |
| `/socials` | `site` + `socials` via `FramedCard` | centered card: name, tagline, one `╔═╗` box per non-empty social URL from `getSocialLinks()`; no Email box on the card (Email copy lives in the MENU) |

Each route renders `<TextScreen title=…>` and hands its content to a flow (`ScreenBody`,
`NewsBody`, `ArticleBody`, `CoolProjectsBody` or `MarkdownFlow`) or to a `FramedCard` (with
`ProjectsCoolStuffButton` adding the bottom-anchored `/coolstuff` link on `/projects`), so
adding a page means adding data plus one short file in `src/app`.

## MENU controls and clipboard
`ScreenControls` takes `nav: ControlLink[]` (and optional extra `links?: ControlLink[]` rows),
where each link is either `{ label, href, id? }` or `{ label, onClick, id? }`; the stable `id`
defaults to `href` then `label`. `TextScreen` maps `site.navLinks` and, when `socials.email` is
set, splices an Email copy control (`id: "email"`, painted as `row4-email`) immediately before
the `socials` nav link — or prepends it if no socials link exists. `/coolstuff` is not in
`navLinks`, so it is unlisted in the MENU and reached from the Projects page button instead
(though it is still listed in `src/app/sitemap.ts`). Clicking the Email control copies the
address through `copyText` in `src/components/rainScreen/clipboard.ts` (async Clipboard API in
secure contexts with a private hidden-textarea `legacyCopy` fallback that appends inside its
`try`, restores focus and selection best-effort, and never marks the focused textarea
`aria-hidden`). It never navigates to `mailto:`; on success
the label becomes `COPIED` for ~1.5s and a polite `aria-live` status says "Email copied to
clipboard". This MENU control is the only Email copy action: `getSocialLinks()` emits URL
boxes only, so the `/socials` card has no Email box (`FramedCard`/`CardLink.copy` still
supports copy boxes, but config emits none).

## Markdown
Body copy is the subset described in `docs/lms/markdown-rendering.md`. One array element is one
block — lists and fences are a single string with `\n` inside, because elements are joined with
a blank line. Standalone links and images (a markdown image or link on its own line) become real
regions when safe: `╔═╗` `TextButton` boxes or `GridEmbed` iframes/images. Embed size hints
(`"WxH"`) are clamped to 4–200 columns × 3–60 rows, and flow embeds clamp their painted rows to
3–60. Links and images
inside prose are reduced to readable text by `inlineToText` instead of becoming regions
(internal → `label`, external → `label → host`, mailto → `label → address`; unsafe links fall
back to the label and inline images to their alt text). URL/embed validation lives in
`src/components/text/embedUrl.ts` and `src/utils/href.ts`; rules are documented in
`docs/lms/markdown-rendering.md`.
