'use client'

import { Children, isValidElement, useEffect, useRef, useState, type ReactNode } from 'react'
import BigText, { pickBigFont, type BigFont } from '@/components/text/bigText'
import GridText from '@/components/text/gridText'
import { useMonoSurface } from '@/components/text/monoSurface'
import RainScreen from '@/components/rainScreen/rainScreen'
import { copyText } from '@/components/rainScreen/clipboard'
import FramedCard from '@/components/rainScreen/framedCard'
import ScreenControls, { type ControlLink } from '@/components/rainScreen/screenControls'
import { ScreenTitleContext, useMobileLayout } from '@/components/rainScreen/screenTitleContext'
import { gothic } from '@/data/fonts/gothic'
import { site, socials } from '@/data/siteConfig'

/** How long the EMAIL control shows COPIED after a successful copy. */
const COPIED_MS = 1500

/** MENU nav rows: the nav links with an Email copy button before `socials`. */
function menuNav(emailCopied: boolean, onCopyEmail: () => void): ControlLink[] {
  const links: ControlLink[] = site.navLinks.map((link) => ({
    label: link.label ? link.label : "",
    href: link.href,
  }))
  const email = socials.email
  if (!email) return links
  const socialIndex = links.findIndex(
    (link) => link.label.toLowerCase() === 'socials' || link.href === '/socials',
  )
  links.splice(socialIndex === -1 ? 0 : socialIndex, 0, {
    id: 'email',
    label: emailCopied ? 'COPIED' : 'Email',
    onClick: onCopyEmail,
  })
  return links
}

/** Paints the screen title in the first glyph font that fits the screen. */
function ScreenTitle({
  title,
  fonts,
  cardCarriesTitle,
  mobile,
}: {
  title: string
  fonts: BigFont[]
  cardCarriesTitle: boolean
  mobile: boolean
}) {
  const { metrics } = useMonoSurface()
  // On mobile the boxed layout carries the title in its card rail instead.
  if (mobile && cardCarriesTitle) return null
  const font = pickBigFont(fonts, title, metrics.cols, { gap: 1, lower: true, pad: 2 })

  if (font) {
    return (
      <BigText font={font} text={title} align="center" row={3} gap={1} lower border pad={2} />
    )
  }
  if (metrics.cols <= 0) return null
  // No glyph font fits: plain bold text keeps the title readable.
  return <GridText id="screen-title" text={title.toUpperCase()} row={4} bold cols={Math.max(title.length, 12)} />
}

export interface TextScreenProps {
  /** Painted as big glyphs at the top of the screen. */
  title: string
  /** Glyph fonts, largest first; the first that fits is painted. */
  fonts?: BigFont[]
  /** Grid regions belonging to this screen: GridText, GridEmbed, … */
  children?: ReactNode
  /** Draw the `+-+` frame around the screen. */
  frame?: boolean
  className?: string
}

/**
 * One full-viewport text screen: rain in a character grid, a big glyph title,
 * whatever regions the page adds, and the shared `MENU` / `RAIN` controls.
 */
export default function TextScreen({
  title,
  fonts = [gothic],
  children,
  frame = true,
  className = '',
}: TextScreenProps) {
  const [emailCopied, setEmailCopied] = useState(false)
  const copiedTimer = useRef<number | null>(null)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current)
    }
  }, [])

  const copyEmail = () => {
    const email = socials.email
    if (!email) return
    void copyText(email).then((copied) => {
      if (!copied || !mounted.current) return
      setEmailCopied(true)
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current)
      copiedTimer.current = window.setTimeout(() => {
        copiedTimer.current = null
        setEmailCopied(false)
      }, COPIED_MS)
    })
  }

  const cardCarriesTitle = Children.toArray(children).some(
    (child) => isValidElement(child) && child.type === FramedCard,
  )
  const mobile = useMobileLayout()

  return (
    <section
      aria-label={`${site.name} — ${title}`}
      // min-h-screen, not h-screen: the surface grows past one windowful when
      // the page's regions need more rows, and the document scrolls.
      className={`relative min-h-screen w-full overflow-hidden bg-black text-white ${className}`}
    >
      <RainScreen border={frame}>
        <ScreenTitleContext.Provider value={{ title, fonts, cardCarriesTitle, mobile }}>
          <ScreenTitle
            title={title}
            fonts={fonts}
            cardCarriesTitle={cardCarriesTitle}
            mobile={mobile}
          />
          {children}
        </ScreenTitleContext.Provider>
        <ScreenControls nav={menuNav(emailCopied, copyEmail)} />
      </RainScreen>
      <span role="status" aria-live="polite" className="sr-only">
        {emailCopied ? 'Email copied to clipboard' : ''}
      </span>
    </section>
  )
}
