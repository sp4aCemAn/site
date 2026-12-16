// Border-bleed probe (diagnostic, not a full test suite): looks for rain ink
// escaping the inner field of the framed character grid, including across a
// window resize.
//
// Current RainScreen invariants being checked:
//  - outer ring: top/bottom rows are `+---...+`, middle rows start/end with `|`;
//  - every row keeps the same width after the window narrows (cols from row 0);
//  - rain keeps a one-cell gap beside the vertical ring borders: columns 1 and
//    cols-2 of middle rows stay free of rain glyphs (`|`, `·`, `~`), while rain
//    may sit directly under/above the top/bottom ring rows;
//  - the ring itself stays intact: middle-row ring cells are `|` and the
//    top/bottom rows are `+`/`-` only;
//  - resize never leaves stale-width rows or drops painting outside the grid.
//
// Dev-only dependency (never a site dependency):
//   npm install --no-save puppeteer-core
//   node tests/inspect-border.mjs [url]     (default http://localhost:3000/)
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  GRID_HOST_SELECTOR,
  GRID_ROW_SELECTOR,
  waitFrames,
  waitForGridReady,
  withBrowser,
} from '../scripts/lib/browser.mjs'

const url = process.argv[2] ?? 'http://localhost:3000/'
const shotPath = join(tmpdir(), 'border-after-resize.png')

const probe = ({ hostSelector, rowSelector }) => {
  const host = document.querySelector(hostSelector)
  if (!host) return { error: 'grid host not found' }
  const rows = [...host.querySelectorAll(rowSelector)].map((d) => d.textContent)
  if (!rows.length) return { error: 'no painted rows found' }

  const cols = rows[0].length
  const lastRow = rows.length - 1
  const rainGlyph = /[|·~]/
  let badFrameRows = 0
  let frameIntegrity = 0
  let widthMismatch = 0
  let marginBleed = 0
  let rainInk = 0
  const violations = []

  rows.forEach((line, r) => {
    if (line.length !== cols) {
      widthMismatch += 1
      if (violations.length < 30) {
        violations.push(`row ${r}: width ${line.length} != ${cols}`)
      }
      return
    }
    if (r === 0 || r === lastRow) {
      const inner = line.slice(1, cols - 1)
      if (
        line[0] !== '+' ||
        line[cols - 1] !== '+' ||
        /[^+-]/.test(inner) ||
        inner.includes('+') ||
        cols < 3
      ) {
        badFrameRows += 1
        if (violations.length < 30) {
          violations.push(`row ${r}: bad horizontal frame "${line.slice(0, 24)}"`)
        }
      }
      return
    }
    if (line[0] !== '|' || line[cols - 1] !== '|') {
      frameIntegrity += 1
      if (violations.length < 30) {
        violations.push(`row ${r}: missing side frame`)
      }
    }
    const leftMargin = line[1] ?? ''
    const rightMargin = line[cols - 2] ?? ''
    if (rainGlyph.test(leftMargin) || rainGlyph.test(rightMargin)) {
      marginBleed += 1
      if (violations.length < 30) {
        violations.push(
          `row ${r}: rain in side margin (left "${leftMargin}", right "${rightMargin}")`,
        )
      }
    }
    rainInk += (line.slice(1, cols - 1).match(rainGlyph) || []).length
  })

  return {
    cols,
    rows: rows.length,
    rainInk,
    badFrameRows,
    frameIntegrity,
    widthMismatch,
    marginBleed,
    violations,
  }
}

let pass = 0
let fail = 0
const check = (label, result) => {
  const problems = []
  if (result.error) problems.push(result.error)
  if (result.badFrameRows) problems.push(`badFrameRows=${result.badFrameRows}`)
  if (result.frameIntegrity) problems.push(`frameIntegrity=${result.frameIntegrity}`)
  if (result.widthMismatch) problems.push(`widthMismatch=${result.widthMismatch}`)
  if (result.marginBleed) problems.push(`marginBleed=${result.marginBleed}`)
  if (result.rows < 7 || result.cols < 7) {
    problems.push(`grid too small (${result.cols}x${result.rows})`)
  }
  const summary = {
    cols: result.cols,
    rows: result.rows,
    rainInk: result.rainInk,
    badFrameRows: result.badFrameRows,
    frameIntegrity: result.frameIntegrity,
    widthMismatch: result.widthMismatch,
    marginBleed: result.marginBleed,
  }
  if (problems.length) {
    fail += 1
    console.error(`FAIL ${label}:`, JSON.stringify(summary))
    for (const violation of result.violations ?? []) console.error(`  ${violation}`)
  } else {
    pass += 1
    console.log(`PASS ${label}:`, JSON.stringify(summary))
  }
}

await withBrowser(async (b) => {
  const p = await b.newPage()
  try {
    await p.setViewport({ width: 390, height: 844 })
    await p.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
    await waitForGridReady(p, { timeout: 30000 })

    const args = {
      hostSelector: GRID_HOST_SELECTOR,
      rowSelector: GRID_ROW_SELECTOR,
    }

    // Wait until rain has actually entered the inner field, then settle one
    // rendering frame before probing.
    await p.waitForFunction(
      ({ hostSelector, rowSelector }) => {
        const host = document.querySelector(hostSelector)
        const rows = host ? [...host.querySelectorAll(rowSelector)] : []
        return rows.some((row) => /[|·~]/.test(row.textContent.slice(1, -1)))
      },
      { timeout: 10000 },
      args,
    )
    await waitFrames(p, 2)
    const beforeResize = await p.evaluate(probe, args)
    check('static 390px', beforeResize)

    await p.setViewport({ width: 300, height: 844 })
    // Settle once the grid has re-measured to the narrower column count.
    const priorCols = beforeResize.cols
    await p.waitForFunction(
      ({ hostSelector, rowSelector, oldCols }) => {
        const host = document.querySelector(hostSelector)
        const row = host?.querySelector(rowSelector)
        return !!row && row.textContent.length > 0 && row.textContent.length !== oldCols
      },
      { timeout: 10000 },
      { ...args, oldCols: priorCols },
    )
    await waitFrames(p, 2)
    check('after resize 300px', await p.evaluate(probe, args))

    // Let the rain run across the resized grid to catch stale-column drops.
    await waitFrames(p, 45)
    check('after resize + 45 frames', await p.evaluate(probe, args))

    await p.screenshot({
      path: shotPath,
      clip: { x: 0, y: 0, width: 300, height: 500 },
    })
    console.log(`screenshot: ${shotPath}`)
  } finally {
    await p.close()
  }
})

console.log(`inspect-border: ${pass} passed, ${fail} failed`)
if (fail > 0) process.exitCode = 1
