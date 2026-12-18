import MarkdownFlow from '@/components/text/markdownFlow'
import type { ScreenContent } from '@/data/siteConfig'

/** First body row below the painted screen title. */
export const TITLE_TOP = 17

/**
 * The content region shared by the plain screens: one markdown flow, painted
 * down the grid from `top`. Embeds and links inside it become real regions.
 */
export default function ScreenBody({
  screen,
  prefix,
  top = TITLE_TOP,
}: {
  screen: ScreenContent
  prefix: string
  top?: number
}) {
  return <MarkdownFlow id={`${prefix}-body`} content={screen.blurb ?? []} top={top} />
}
