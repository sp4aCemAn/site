import type { Cell } from '@/components/text/monoGrid'
import { inkClass } from '@/components/text/monoGrid'
import type { Rect } from '@/components/text/monoSurface'

export type Run = { text: string; cls: string }

const EMPTY_ROW: Cell[] = []

function runsEqual(a: Run[], b: Run[]): boolean {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i].text !== b[i].text || a[i].cls !== b[i].cls) return false
  }
  return true
}

/**
 * Two-layer character grid for a monospace screen.
 *
 * `base` holds the stable ink (frame, labels) and is only rebuilt when the
 * screen geometry or a region's state changes. `ink` holds the rain and is
 * repainted per frame, but only for the rows the drops actually touched — the
 * rows in between keep their previous run arrays by reference so React can skip
 * them entirely.
 */
export class RainGrid {
  cols = 0
  rows = 0

  private base: Cell[][] = []
  private ink: (Cell[] | null)[] = []
  private inkRows: number[] = []
  private blocked = new Uint8Array(0)
  private dirty = new Uint8Array(0)
  private out: Run[][] = []
  private snapshot: Run[][] = []

  resize(cols: number, rows: number) {
    if (cols === this.cols && rows === this.rows) return
    this.cols = cols
    this.rows = rows
    // `setBase` supplies the real cells immediately after `resize`; keeping an
    // empty layer here avoids allocating the base grid twice on every resize.
    this.base = []
    this.ink = new Array(rows).fill(null)
    this.inkRows = []
    this.blocked = new Uint8Array(cols * rows)
    this.dirty = new Uint8Array(rows)
    this.out = Array.from({ length: rows }, () => [])
    this.snapshot = this.out.slice()
  }

  /**
   * Stable ink: frame ring plus every region. The region rects become the
   * keep-out mask, so rain never paints inside a label, box or embed.
   */
  setBase(cells: Cell[][], rects: Rect[]) {
    this.base = cells
    this.blocked.fill(0)
    for (const rect of rects) {
      for (let r = rect.row; r < rect.row + rect.rows; r++) {
        if (r < 0 || r >= this.rows) continue
        for (let c = rect.col; c < rect.col + rect.cols; c++) {
          if (c < 0 || c >= this.cols) continue
          this.blocked[r * this.cols + c] = 1
        }
      }
    }
    for (let r = 0; r < this.rows; r++) this.dirty[r] = 1
  }

  /**
   * Active-state patch: the persistent base matrix was edited in place for the
   * given rects and the frame, region set and keep-out mask are unchanged, so
   * only the rows those rects cover are marked dirty. The mask is not rescanned
   * and no other row is touched.
   */
  patchBase(cells: Cell[][], rects: Rect[]) {
    this.base = cells
    for (const rect of rects) {
      const start = Math.max(0, rect.row)
      const end = Math.min(this.rows, rect.row + rect.rows)
      for (let r = start; r < end; r++) this.dirty[r] = 1
    }
  }

  isBlocked(row: number, col: number): boolean {
    if (row < 0 || row >= this.rows || col < 0 || col >= this.cols) return true
    return this.blocked[row * this.cols + col] === 1
  }

  /** Brightest glyph wins the cell, like a terminal redraw. */
  setInk(row: number, col: number, glyph: string, opacity: number, bold = false) {
    if (this.isBlocked(row, col)) return
    let cells = this.ink[row]
    if (!cells) {
      cells = new Array(this.cols).fill(null)
      this.ink[row] = cells
      this.inkRows.push(row)
    }
    const prev = cells[col]
    if (!prev || prev.opacity < opacity) {
      cells[col] = { glyph, opacity, bold }
      this.dirty[row] = 1
    }
  }

  /**
   * Drop every rain cell painted since the last clear. Rows that were never
   * touched stay unallocated, so clearing is proportional to active rain only.
   */
  clearInk() {
    for (const r of this.inkRows) {
      if (!this.ink[r]) continue
      this.ink[r] = null
      this.dirty[r] = 1
    }
    this.inkRows.length = 0
  }

  /** Compose the marked rows into runs; unchanged rows keep their array. */
  commit(): Run[][] {
    let changed = false
    for (let r = 0; r < this.rows; r++) {
      if (!this.dirty[r]) continue
      const runs = this.buildRow(r)
      if (!runsEqual(runs, this.out[r])) {
        this.out[r] = runs
        changed = true
      }
      this.dirty[r] = 0
    }
    if (changed || this.snapshot.length !== this.rows) {
      this.snapshot = this.out.slice()
    }
    return this.snapshot
  }

  private buildRow(r: number): Run[] {
    const inkRow = this.ink[r]
    const baseRow = this.base[r] ?? EMPTY_ROW
    const runs: Run[] = []
    let text = ''
    let cls = ''
    let gap = 0

    for (let c = 0; c < this.cols; c++) {
      const cell = (inkRow ? inkRow[c] : null) ?? baseRow[c]
      if (!cell || cell.glyph === ' ') {
        if (text) {
          runs.push({ text, cls })
          text = ''
          cls = ''
        }
        gap++
        continue
      }
      const next = inkClass(cell.opacity, Boolean(cell.bold))
      if (text && next !== cls) {
        runs.push({ text, cls })
        text = ''
        cls = ''
      }
      // Blanks are invisible, so they ride along inside the neighbouring run
      // instead of getting a span of their own.
      if (gap > 0) {
        text += ' '.repeat(gap)
        gap = 0
      }
      if (!cls) cls = next
      text += cell.glyph
    }
    if (text) runs.push({ text, cls })
    return runs
  }
}
