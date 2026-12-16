# Content Delivery

Content is data, screens are functions of that data, and nothing is generated into the tree.

## Sources
- `src/data/siteConfig.ts` — `site` (name, tagline, description, `navLinks`), `socials`,
  one `ScreenContent` per screen (`homeScreen`, `newsScreen`, `projectsScreen`,
  `coolStuffScreen`), `articles: Article[]`, and `getNewsItems()`, which maps `articles`
  to `{ label: "date · title", href: "/news/<slug>", summary }` boxes in array order.
- `src/data/fonts/` — glyph block arrays (`BigFont`) used for headings.

## Routes
| route | source | notes |
| --- | --- | --- |
| `/` | `site` + `homeScreen` | wordmark title, intro flow |
| `/news` | `newsScreen` + `getNewsItems()` | one box per article, summary beneath |
| `/news/[slug]` | `articles` | `generateStaticParams`, `dynamicParams = false`: every post is prerendered by `npm run build` and unknown slugs 404. If `articles` is empty, `generateStaticParams` emits the `EMPTY_SLUG = "unpublished"` placeholder so the static export still builds; that page renders a "Nothing is published yet" note. |
| `/projects`, `/coolstuff` | their `ScreenContent` | markdown bodies with image/video embeds |
| `/dotfiles` | `dotfilesScreen` + `dotfilesLinks` | centered `FramedCard`: one `╔═╗` box per config repo |
| `/socials` | `site` + `socials` via `FramedCard` | centered card: name, tagline, one `╔═╗` box per non-empty social (via `getSocialLinks()`, which also drives the MENU socials row) |

Each route renders `<TextScreen title=…>` and hands its content to `<MarkdownFlow>` (directly
or via `ScreenBody`/`NewsBody`/`ArticleBody`), so adding a page means adding data plus one
short file in `src/app`.

## Markdown
Body copy is the subset described in `docs/lms/markdown-rendering.md`. One array element is one
block — lists and fences are a single string with `\n` inside, because elements are joined with
a blank line. Standalone links and images (a markdown image or link on its own line) become real
regions: `╔═╗` `TextButton` boxes or `GridEmbed` iframes/images. Links and images inside prose
are reduced to readable text by `inlineToText` instead of becoming regions.
