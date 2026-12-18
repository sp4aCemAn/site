'use client'

import Link from 'next/link'
import { useCallback, useMemo } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { ringCells, writeCells, type Cell } from '@/components/text/monoGrid'
import { useMonoSurface, type RegionState } from '@/components/text/monoSurface'
import { useRegion } from '@/components/text/useRegion'
import { classifyHref } from '@/utils/href'

/** Default extra hit rows above and below a label row. */
const DEFAULT_PAD_ROWS = 1

/** Rows a TextButton occupies: the label row plus `padRows` above and below. */
export function textButtonRows(padRows: number = DEFAULT_PAD_ROWS): number {
  return padRows * 2 + 1
}

export interface TextButtonProps {
  /** Stable id; routes hover/focus state back into the painted grid. */
  id: string
  label: string
  /** Page or URL. Omit for a pure action. */
  href?: string
  onClick?: () => void
  external?: boolean
  /** Column of the label's first character. Ignored when `align` is set. */
  col?: number
  /** Row of the label; counted from `anchor`. */
  row?: number
  anchor?: 'top' | 'bottom'
  /** `end` runs flush to the last column; use `col` to stay inside a frame. */
  align?: 'start' | 'center' | 'end'
  /** Blank cells painted around the label. */
  pad?: number
  /** Extra hit rows above and below the label row. */
  padRows?: number
  /** Draw a `╔═╗ ║ ║ ╚═╝` box around the label. */
  border?: boolean
  className?: string
}

/** `trailingSlash: true` would 308 every bare href, so normalize here. */
function toStaticHref(href: string) {
  if (!href.startsWith('/') || href.startsWith('//')) return href
  if (href.includes('?') || href.includes('#')) return href
  return href.endsWith('/') ? href : `${href}/`
}

/**
 * A real, focusable link/button with no chrome of its own: only its label and
 * `╔═╗` box are visible, painted into the surface's character grid. Hover,
 * focus and press bold the glyphs.
 */
export default function TextButton({
  id,
  label,
  href,
  onClick,
  external = false,
  col = 0,
  row = 0,
  anchor = 'top',
  align = 'start',
  pad = 0,
  padRows = DEFAULT_PAD_ROWS,
  border = true,
  className = '',
}: TextButtonProps) {
  const { metrics, setActive } = useMonoSurface()
  const chars = Array.from(label)
  const cellCols = chars.length + pad * 2
  const cellRows = textButtonRows(padRows)
  const labelRow = padRows

  const startCol =
    align === 'center'
      ? Math.floor((metrics.cols - cellCols) / 2)
      : align === 'end'
        ? metrics.cols - cellCols
        : col - pad
  const startRow = anchor === 'bottom' ? metrics.rows - cellRows - row : row

  const draw = useCallback(
    (state: RegionState): Cell[][] => {
      const bold = state !== 'idle'
      const edge = border
        ? ringCells(cellRows, cellCols, { opacity: state === 'idle' ? 0.7 : 1, bold })
        : Array.from({ length: cellRows }, () => new Array<Cell | null>(cellCols).fill(null))
      // The rain cannot reach these cells (the rect is masked out), so the
      // label always sits on an empty field.
      return writeCells(edge, labelRow, pad, label, {
        opacity: state === 'press' ? 0.55 : 1,
        bold,
      })
    },
    [border, cellCols, cellRows, labelRow, pad, label],
  )

  const region = useMemo(
    () =>
      metrics.cols > 0
        ? {
          id,
          rect: { col: startCol, row: startRow, cols: cellCols, rows: cellRows },
          reserve: anchor === 'bottom' ? undefined : startRow + cellRows,
          draw,
        }
        : null,
    [id, draw, startCol, startRow, cellCols, cellRows, metrics.cols, anchor],
  )
  useRegion(region)

  if (metrics.cols <= 0 || metrics.rows <= 0) return null

  const boxStyle: CSSProperties = {
    position: 'absolute',
    left: startCol * metrics.charWidth,
    top: startRow * metrics.lineHeight,
    width: cellCols * metrics.charWidth,
    height: cellRows * metrics.lineHeight,
  }

  const activate = (next: RegionState) => () => setActive(id, next)
  const handlers = {
    onMouseEnter: activate('hover'),
    onMouseLeave: activate('idle'),
    onPointerDown: activate('press'),
    onPointerUp: activate('hover'),
    onFocus: activate('focus'),
    onBlur: activate('idle'),
  }

  const chrome =
    `appearance-none block border-0 bg-transparent m-0 p-0 text-left leading-none ` +
    `text-transparent outline-none cursor-pointer select-none ${className}`
  const inner: ReactNode = <span className="sr-only">{label}</span>

  if (href) {
    const info = classifyHref(href)
    if (info.kind !== 'unsafe') {
      if (info.kind === 'internal' && !external) {
        return (
          <Link
            href={toStaticHref(info.href)}
            aria-label={label}
            className={chrome}
            style={boxStyle}
            {...handlers}
          >
            {inner}
          </Link>
        )
      }
      const newTab = external || info.kind === 'external'
      return (
        <a
          href={info.href}
          {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          aria-label={label}
          className={chrome}
          style={boxStyle}
          {...handlers}
        >
          {inner}
        </a>
      )
    }
    // Unsafe href (javascript:, data:, //host, ...): paint the label without
    // any navigable target.
    return (
      <span
        aria-label={label}
        className={`block border-0 bg-transparent m-0 p-0 text-left leading-none text-transparent select-none ${className}`}
        style={boxStyle}
      >
        {inner}
      </span>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={chrome}
      style={boxStyle}
      {...handlers}
    >
      {inner}
    </button>
  )
}
