'use client'

import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import { resolveEmbed, type EmbedKind } from '@/components/text/embedUrl'
import { ringCells, startColFor, startRowFor } from '@/components/text/monoGrid'
import { useMonoSurface } from '@/components/text/monoSurface'
import { useRegion } from '@/components/text/useRegion'
import { PublicImage } from '@/utils/getImage'

export { resolveEmbed, type EmbedKind } from '@/components/text/embedUrl'

export interface GridEmbedProps {
  /** Stable id for the region. */
  id: string
  /** YouTube/Vimeo URL (or bare YouTube id), an image path, or any URL. */
  src: string
  /** Accessible name for the embed and its painted rail. */
  title: string
  kind?: EmbedKind
  /** Box height in cells, including the border. */
  rows: number
  /** Box width in cells. Omit to derive it from `rows` and `aspect`. */
  cols?: number
  /** Width/height ratio used when `cols` is not set. Defaults to 16:9. */
  aspect?: number
  col?: number
  row?: number
  anchor?: 'top' | 'bottom'
  align?: 'start' | 'center' | 'end'
  /** Rail text; defaults to `title`. */
  label?: string
  fit?: 'contain' | 'cover'
}

/**
 * A real web canvas (iframe or image) placed inside the text screen. Its box is
 * painted as `╔═╗` glyph cells with the title in the rail, and the rect is
 * masked so the rain never falls over it.
 */
export default function GridEmbed({
  id,
  src,
  title,
  kind,
  rows,
  cols,
  aspect = 16 / 9,
  col = 0,
  row = 0,
  anchor = 'top',
  align = 'center',
  label,
  fit = 'contain',
}: GridEmbedProps) {
  const { metrics } = useMonoSurface()
  const embed = useMemo(() => resolveEmbed(src, kind), [src, kind])

  // Deriving the width from the row count keeps the canvas at its own aspect
  // ratio no matter which monospace font the visitor's machine resolves.
  const width = useMemo(() => {
    if (cols !== undefined) return cols
    if (metrics.charWidth <= 0) return 0
    const innerRows = Math.max(1, rows - 2)
    const pixels = innerRows * metrics.lineHeight * aspect
    return Math.round(pixels / metrics.charWidth) + 2
  }, [cols, rows, aspect, metrics.charWidth, metrics.lineHeight])

  const startCol = startColFor(metrics.cols, width, col, align)
  const startRow = startRowFor(metrics.rows, rows, row, anchor)

  const fits =
    embed !== null &&
    metrics.cols > 0 &&
    width > 3 &&
    rows > 2 &&
    width <= metrics.cols - 2

  const region = useMemo(
    () =>
      fits
        ? {
            id,
            rect: { col: startCol, row: startRow, cols: width, rows },
            reserve: anchor === 'bottom' ? undefined : startRow + rows,
            draw: () =>
              ringCells(rows, width, { opacity: 0.7 }, (label ?? title).toUpperCase()),
          }
        : null,
    [fits, id, startCol, startRow, width, rows, label, title, anchor],
  )
  useRegion(region)

  if (!region || !fits || !embed || metrics.charWidth <= 0) return null

  // One cell of clearance inside the border, sized in the grid's own units.
  const canvasStyle: CSSProperties = {
    position: 'absolute',
    left: (startCol + 1) * metrics.charWidth,
    top: (startRow + 1) * metrics.lineHeight,
    width: (width - 2) * metrics.charWidth,
    height: (rows - 2) * metrics.lineHeight,
  }

  if (embed.kind === 'image') {
    return (
      <div style={canvasStyle} className="overflow-hidden bg-black">
        <PublicImage
          src={embed.url}
          alt={title}
          fill
          sizes={`${Math.round((width - 2) * metrics.charWidth)}px`}
          style={{ objectFit: fit }}
        />
      </div>
    )
  }

  if (embed.kind === 'video') {
    return (
      <iframe
        src={embed.url}
        title={title}
        style={{ ...canvasStyle, border: 0 }}
        className="bg-black"
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
        sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
        allow="encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
      />
    )
  }

  // Unknown https frame embeds stay in an opaque origin: scripts are allowed,
  // but never `allow-same-origin` (and never top navigation) with them.
  return (
    <iframe
      src={embed.url}
      title={title}
      style={{ ...canvasStyle, border: 0 }}
      className="bg-black"
      loading="lazy"
      referrerPolicy="strict-origin-when-cross-origin"
      sandbox="allow-scripts allow-popups"
    />
  )
}
