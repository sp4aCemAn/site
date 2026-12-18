'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { Cell, Metrics } from '@/components/text/monoGrid'

export type RegionState = 'idle' | 'hover' | 'focus' | 'press'

export type Rect = {
  col: number
  row: number
  cols: number
  rows: number
}

export type Region = {
  id: string
  rect: Rect
  /** Cells for one state; row 0 of the result is the rect's top row. */
  draw: (state: RegionState) => Cell[][]
  /**
   * Rows this region needs measured from the top of the screen. The surface
   * grows its canvas to the largest reservation, so content taller than the
   * window scrolls instead of disappearing.
   */
  reserve?: number
  /**
   * Extra rain keep-out rects beyond `rect` itself, for cells that belong to
   * this region's footprint but are painted by other regions. A composite
   * screen (a card frame with buttons inside) paints as several
   * non-overlapping regions, and the gaps between them must not take rain —
   * listed here, painted by nobody.
   */
  mask?: Rect[]
}

export type MonoSurface = {
  metrics: Metrics
  registerRegion: (region: Region) => () => void
  setActive: (id: string, state: RegionState) => void
  /** Repaint without advancing the simulation (hover after a burst settled). */
  repaint: () => void
  /** Whether the simulation is currently falling. */
  raining: boolean
  toggleRain: () => void
  /**
   * Rows a bottom-anchored group needs up from the bottom edge. The canvas adds
   * the largest footprint to every top reservation, so flowing content never
   * runs into the controls.
   */
  reserveFooter: (id: string, rows: number) => void
}

const MonoSurfaceContext = createContext<MonoSurface | null>(null)

export function MonoSurfaceProvider({
  value,
  children,
}: {
  value: MonoSurface
  children: ReactNode
}) {
  return (
    <MonoSurfaceContext.Provider value={value}>
      {children}
    </MonoSurfaceContext.Provider>
  )
}

export function useMonoSurface(): MonoSurface {
  const surface = useContext(MonoSurfaceContext)
  if (!surface) {
    throw new Error('useMonoSurface must be used inside a <RainScreen> text surface')
  }
  return surface
}

export type LineSlot = { index: number; col: number; cols: number }

export type LayoutOptions = {
  /** Painted width in cells of each label; defaults to `label.length`. */
  widthOf?: (label: string) => number
  /** Drop labels wider than the available line instead of overflowing it. */
  skipWide?: boolean
}

/**
 * Pack labels into centered lines of `gap`-spaced slots, wrapping when a line
 * would no longer fit between the frame edges. `minCol` is the clearance on
 * each side and the minimum slot column. Returns one array per line.
 */
export function layoutLines(
  labels: string[],
  cols: number,
  gap = 3,
  minCol = 1,
  { widthOf = (label: string) => label.length, skipWide = false }: LayoutOptions = {},
): LineSlot[][] {
  if (cols <= 0) return []
  const available = cols - minCol * 2
  const widths = labels.map(widthOf)
  const groups: number[][] = [[]]
  let used = 0
  labels.forEach((_label, index) => {
    const width = widths[index]
    if (skipWide && width > available) return
    const group = groups[groups.length - 1]
    if (!group.length) {
      group.push(index)
      used = width
      return
    }
    const need = width + gap
    if (used + need > available) {
      groups.push([index])
      used = width
    } else {
      group.push(index)
      used += need
    }
  })

  return groups.map((group) => {
    const total =
      group.reduce((sum, index) => sum + widths[index], 0) + gap * (group.length - 1)
    let col = Math.max(minCol, Math.floor((cols - total) / 2))
    return group.map((index) => {
      const slot = { index, col, cols: widths[index] }
      col += widths[index] + gap
      return slot
    })
  })
}

/**
 * Draw results depend only on the memoized region object and the state, so
 * keep them per region/state and reuse the matrices across base rebuilds.
 * WeakMap entries disappear with the region when its props change or it
 * unmounts. Cell values are immutable snapshots; stamping only copies refs.
 */
const drawCache = new WeakMap<Region, Partial<Record<RegionState, Cell[][]>>>()

function drawRegion(region: Region, state: RegionState): Cell[][] {
  let states = drawCache.get(region)
  if (!states) {
    states = {}
    drawCache.set(region, states)
  }
  let cells = states[state]
  if (!cells) {
    cells = region.draw(state)
    states[state] = cells
  }
  return cells
}

/** Stamp region cells over the grid; the region owns every cell it covers. */
export function stampRegions(
  grid: Cell[][],
  regions: Region[],
  stateOf: (region: Region) => RegionState,
) {
  for (const region of regions) {
    const cells = drawRegion(region, stateOf(region))
    for (let r = 0; r < cells.length; r++) {
      const target = grid[region.rect.row + r]
      if (!target) continue
      for (let c = 0; c < cells[r].length; c++) {
        if (region.rect.col + c < 0 || region.rect.col + c >= target.length) continue
        target[region.rect.col + c] = cells[r][c]
      }
    }
  }
}
