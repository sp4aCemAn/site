'use client'

import { Fragment, useCallback, useMemo } from 'react'
import TextButton from '@/components/text/textButton'
import { writeCells, type Cell } from '@/components/text/monoGrid'
import { useMonoSurface, type Region } from '@/components/text/monoSurface'
import { useRegion } from '@/components/text/useRegion'
import { copyText } from '@/components/rainScreen/clipboard'
import { useScreenTitle } from '@/components/rainScreen/screenTitleContext'
import { isExternalHref } from '@/utils/href'
import type { CardLink } from '@/data/siteConfig'

export interface CardLine {
  /** Painted centered; an empty string reserves a blank row. */
  text: string
  opacity?: number
  bold?: boolean
}

export interface FramedCardProps {
  /** Stable id; the region ids derive from it. */
  id: string
  /** Label set into the top rail; empty string for none. */
  label?: string
  /** Text rows inside the card, top down. */
  lines: CardLine[]
  /** One `╔═╗` box per link, wrapped into centered lines inside the card. */
  links: CardLink[]
  /** Row the card's top rail occupies. */
  row?: number
}

/** One bordered box (3 rows) plus a blank row, per wrapped line of links. */
const BUTTON_STRIDE = 4
/** Footer block: blank row with side rails, then the bottom rail. */
const FOOTER_ROWS = 2
/** Blank columns between two link boxes on the same line. */
const BOX_GAP = 2

/**
 * Regions here must not overlap: a later-stamped region erases every cell it
 * covers, and effect order does not guarantee who stamps last. So the card is
 * two regions that never touch a button's rect — the header block above the
 * link rows and the footer block below them — and the TextButtons own the rows
 * in between. Order-independent, and the rain is masked out of all of them.
 */
export default function FramedCard({
  id,
  label = '',
  lines,
  links,
  row = 17,
}: FramedCardProps) {
  const { metrics } = useMonoSurface()
  const rail = '║'
  const screenTitle = useScreenTitle()
  // Mobile layout: the screen drops its top title and the card carries it as
  // the rail label instead.
  const cardLabel =
    screenTitle?.cardCarriesTitle && screenTitle.mobile
      ? screenTitle.title.toUpperCase()
      : label

  // Header block: top rail, a blank row, the text lines, a trailing blank row.
  const headerRows = 2 + lines.length + 1

  // Card interior: wide enough for the text lines, capped by the screen.
  const inner = useMemo(() => {
    if (metrics.cols <= 6) return 0
    const cap = metrics.cols - 6
    if (cap < 24) return 0
    const widest = lines.reduce(
      (max, line) => Math.max(max, Array.from(line.text).length),
      20,
    )
    return Math.max(24, Math.min(widest + 4, cap, 56))
  }, [lines, metrics.cols])

  /** Pack box widths into centered lines that fit the card interior. */
  const packed = useMemo(() => {
    const labels = links.map((link) => link.label.toUpperCase())
    const lines: { index: number; col: number }[][] = []
    let indexes: number[] = []
    let used = 0
    const flush = () => {
      if (!indexes.length) return
      const total =
        indexes.reduce((sum, i) => sum + labels[i].length + 2, 0) +
        BOX_GAP * (indexes.length - 1)
      let col = Math.max(0, Math.floor((inner - total) / 2))
      const slots = indexes.map((index) => {
        const slot = { index, col }
        col += labels[index].length + 2 + BOX_GAP
        return slot
      })
      lines.push(slots)
      indexes = []
      used = 0
    }
    labels.forEach((label, index) => {
      const width = label.length + 2 // box rails + pad on each side
      // A lone box wider than the interior would cross the card rails; skip it.
      if (width > inner) return
      const need = width + (indexes.length ? BOX_GAP : 0)
      if (indexes.length && used + need > inner) flush()
      indexes.push(index)
      used += need
    })
    flush()
    return lines
  }, [links, inner])

  const cardCols = inner + 2
  const buttonBlock = packed.length > 0 ? packed.length * BUTTON_STRIDE - 1 : 0
  const startCol = Math.max(1, Math.floor((metrics.cols - cardCols) / 2))

  const headerCells = useCallback((): Cell[][] => {
    const cells: Cell[][] = Array.from({ length: headerRows }, () =>
      new Array<Cell | null>(cardCols).fill(null),
    )
    writeCells(cells, 0, 0, `╔${'═'.repeat(inner)}╗`, { opacity: 0.7 })
    if (cardLabel && inner > 0) {
      // Clip the padded rail label to the interior columns (2..inner); the
      // top-right corner sits at cardCols - 1.
      const padded = Array.from(` ${cardLabel} `).slice(0, inner - 1).join('')
      writeCells(cells, 0, 2, padded, { opacity: 1, bold: true })
    }
    for (let r = 1; r < headerRows; r++) {
      cells[r][0] = { glyph: rail, opacity: 0.7 }
      cells[r][cardCols - 1] = { glyph: rail, opacity: 0.7 }
    }
    const centered = (text: string) => 1 + Math.floor((inner - Array.from(text).length) / 2)
    lines.forEach((line, i) => {
      if (!line.text || inner <= 0) return
      const chars = Array.from(line.text)
      // Clamp overlong lines to the interior's first column and clip them so
      // they never overwrite the `║` side rails.
      const start = Math.max(1, centered(line.text))
      const fitted = chars.slice(0, Math.max(0, inner - start + 1))
      writeCells(cells, 2 + i, start, fitted.join(''), {
        opacity: line.opacity ?? 1,
        bold: line.bold ?? false,
      })
    })
    return cells
  }, [lines, cardLabel, inner, cardCols, rail, headerRows])

  const footerCells = useCallback((): Cell[][] => {
    const cells: Cell[][] = Array.from({ length: FOOTER_ROWS }, () =>
      new Array<Cell | null>(cardCols).fill(null),
    )
    cells[0][0] = { glyph: rail, opacity: 0.7 }
    cells[0][cardCols - 1] = { glyph: rail, opacity: 0.7 }
    writeCells(cells, 1, 0, `╚${'═'.repeat(inner)}╝`, { opacity: 0.7 })
    return cells
  }, [inner, cardCols, rail])

  const headerRegion = useMemo<Region | null>(
    () =>
      inner > 0
        ? {
            id: `${id}-card-header`,
            rect: { col: startCol, row, cols: cardCols, rows: headerRows },
            reserve: row + headerRows,
            draw: headerCells,
            // The gaps between the link boxes (columns between and around
            // them, rows between wrapped lines) are owned by the card but
            // painted by nobody — mask the full card so rain stays out.
            mask: [
              {
                col: startCol,
                row,
                cols: cardCols,
                rows: headerRows + buttonBlock + FOOTER_ROWS,
              },
            ],
          }
        : null,
    [id, inner, startCol, row, cardCols, headerRows, buttonBlock, headerCells],
  )
  useRegion(headerRegion)

  const footerRow = row + headerRows + buttonBlock
  const footerRegion = useMemo<Region | null>(
    () =>
      inner > 0
        ? {
            id: `${id}-card-footer`,
            rect: { col: startCol, row: footerRow, cols: cardCols, rows: FOOTER_ROWS },
            reserve: footerRow + FOOTER_ROWS,
            draw: footerCells,
          }
        : null,
    [id, inner, startCol, footerRow, cardCols, footerCells],
  )
  useRegion(footerRegion)

  // The band between header and footer belongs to the link boxes, so the
  // card's side rails would otherwise be unpainted there (the header and
  // footer each only rail their own rows). Two 1-column sliver regions cover
  // it: a packed box always starts at `startCol + 1` or further and ends
  // inside the interior, so the slivers can never overlap a button rect.
  const bandTop = row + headerRows
  const railSliver = useCallback(
    (): Cell[][] =>
      Array.from({ length: buttonBlock }, () => [{ glyph: rail, opacity: 0.7 }]),
    [buttonBlock, rail],
  )
  const leftRailRegion = useMemo<Region | null>(
    () =>
      inner > 0 && buttonBlock > 0
        ? {
            id: `${id}-card-rail-left`,
            rect: { col: startCol, row: bandTop, cols: 1, rows: buttonBlock },
            reserve: bandTop + buttonBlock,
            draw: railSliver,
          }
        : null,
    [inner, id, startCol, bandTop, buttonBlock, railSliver],
  )
  useRegion(leftRailRegion)

  const rightRailRegion = useMemo<Region | null>(
    () =>
      inner > 0 && buttonBlock > 0
        ? {
            id: `${id}-card-rail-right`,
            rect: {
              col: startCol + cardCols - 1,
              row: bandTop,
              cols: 1,
              rows: buttonBlock,
            },
            reserve: bandTop + buttonBlock,
            draw: railSliver,
          }
        : null,
    [inner, id, startCol, cardCols, bandTop, buttonBlock, railSliver],
  )
  useRegion(rightRailRegion)

  if (inner <= 0) return null

  return (
    <>
      {packed.map((slots, lineIndex) => (
        <Fragment key={`${id}-line-${lineIndex}`}>
          {slots.map((slot) => {
            const link = links[slot.index]
            const copy = link.copy
            return (
              <TextButton
                key={`${id}-${link.href ?? link.label}`}
                id={`${id}-${link.href ?? link.label}`}
                label={link.label.toUpperCase()}
                href={link.href}
                onClick={copy ? () => copyText(copy) : undefined}
                external={isExternalHref(link.href)}
                // slot.col is relative to the interior; +1 for the left rail,
                // +1 for the button's own pad of 1.
                col={startCol + slot.col + 2}
                row={row + headerRows + lineIndex * BUTTON_STRIDE}
                pad={1}
              />
            )
          })}
        </Fragment>
      ))}
    </>
  )
}
