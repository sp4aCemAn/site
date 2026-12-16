# Content Delivery

Content is data, screens are functions of that data, and nothing is generated into the tree.

## Sources
- `src/data/siteConfig.ts` — `site` (name, tagline, description, `navLinks`), `socials`
  (including optional `email`), `dotfilesLinks`, `CardLink` (`{ label, href?, copy? }`), one
  `ScreenContent` per screen (`homeScreen`, `newsScreen`,
  `projectsScreen`, `coolStuffScreen`, `dotfilesScreen`, `socialsScreen`), `articles:
  Article[]`, `getNewsItems()` (maps `articles` to `{ label: "date · title", href:
  "/news/<slug>", summary }` boxes in array order) and `getSocialLinks()` (builds the `/socials`
  card's boxes from `socials`: an Email copy box first when `email` is set, then each non-empty
  social URL; empty fields are skipped).
- `src/data/fonts/` — glyph block arrays (`BigFont`) used for headings.

## Routes
| route | source | notes |
| --- | --- | --- |
| `/` | `site` + `homeScreen` | wordmark title, intro flow |
| `/news` | `newsScreen` + `getNewsItems()` | one box per article, summary beneath |
| `/news/[slug]` | `articles` | `generateStaticParams`, `dynamicParams = false`: every post is prerendered by `npm run build` and unknown slugs 404. If `articles` is empty, `generateStaticParams` emits the `EMPTY_SLUG = "unpublished"` placeholder so the static export still builds; that page renders a "Nothing is published yet" note. |
| `/projects`, `/coolstuff` | their `ScreenContent` | markdown bodies with image/video embeds |
| `/dotfiles` | `dotfilesScreen` + `dotfilesLinks` | centered `FramedCard`: one `╔═╗` box per config repo |
| `/socials` | `site` + `socials` via `FramedCard` | centered card: name, tagline, one `╔═╗` box per non-empty social from `getSocialLinks()`; the Email box is a copy action (`CardLink.copy`), not a `mailto` link |

Each route renders `<TextScreen title=…>` and hands its content to `<MarkdownFlow>` (directly
or via `ScreenBody`/`NewsBody`/`ArticleBody`) or to a `FramedCard`, so adding a page means
adding data plus one short file in `src/app`.

## MENU controls and clipboard
`ScreenControls` takes `nav: ControlLink[]` (and optional extra `links?: ControlLink[]` rows),
where each link is either `{ label, href, id? }` or `{ label, onClick, id? }`; the stable `id`
defaults to `href` then `label`. `TextScreen` maps `site.navLinks` and, when `socials.email` is
set, splices an Email copy control (`id: "email"`, painted as `row4-email`) immediately before
the `socials` nav link — or prepends it if no socials link exists. Clicking it copies the
address through `copyText` in `src/components/rainScreen/clipboard.ts` (async Clipboard API in
secure contexts with a hidden-textarea `legacyCopy` fallback that restores focus and selection,
and never marks the focused textarea `aria-hidden`). It never navigates to `mailto:`; on success
the label becomes `COPIED` for ~1.5s and a polite `aria-live` status says "Email copied to
clipboard". The `/socials` card's Email box uses the same `copyText` helper via `CardLink.copy`.

## Markdown
Body copy is the subset described in `docs/lms/markdown-rendering.md`. One array element is one
block — lists and fences are a single string with `\n` inside, because elements are joined with
a blank line. Standalone links and images (a markdown image or link on its own line) become real
regions when safe: `╔═╗` `TextButton` boxes or `GridEmbed` iframes/images. Links and images
inside prose are reduced to readable text by `inlineToText` instead of becoming regions
(internal → `label`, external → `label → host`, mailto → `label → address`; unsafe links fall
back to the label and inline images to their alt text). URL/embed validation lives in
`src/components/text/embedUrl.ts` and `src/utils/href.ts`; rules are documented in
`docs/lms/markdown-rendering.md`.
