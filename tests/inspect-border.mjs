// Border-bleed probe (diagnostic, not a full test suite): looks for rain ink
// escaping the inner field of the framed character grid, including across a
// window resize.
//
// Current RainScreen invariants being checked:
//  - outer ring: top/bottom rows are `+---...+`, middle rows start/end with `|`;
//  - every row keeps the same width after the window narrows (cols from row 0);
//  - rain ink appears in the interior (columns 1..cols-2, rows 1..rows-2) when
//    the stored rain preference (`textscreen.rain`) is not `off`;
//  - the ring itself stays intact: top/bottom rows are `+`/`-` only and
//    middle-row ring cells are `|`, so no drop overwrites a frame cell;
//  - resize never leaves stale-width rows (a narrowed grid re-measures to the
//    new column count, and every row stays exactly that wide).
//
// Dev-only dependency (never a site dependency):
//   npm install --no-save puppeteer-core
//   node tests/inspect-border.mjs [url]     (default http://localhost:3000/)
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  GRID_HOST_SELECTOR,
  GRID_ROW_SELECTOR,
  createReporter,
  urlArg,
  waitFrames,
  waitForGridReady,
  withBrowser,
} from '../scripts/lib/browser.mjs'

let url
try {
  url = urlArg(process.argv[2])
} catch (error) {
  console.error(error.message)
  process.exit(1)
}

const shotPath = join(tmpdir(), 'border-after-resize.png')
// Wait long enough for the ResizeObserver-driven re-measure, but turn a stuck
// column count into a clear FAIL instead of a generic timeout.
const RESIZE_TIMEOUT_MS = 5000
// Initial rain wait: a framed loop-rain screen normally shows ink within a few
// frames. A timeout is left for the rainInk check to report as a FAIL.
const RAIN_WAIT_TIMEOUT_MS = 10000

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
  let rainInk = 0
  const violations = []
  // Read the preference the same way the app does (default on; storage can
  // throw in private mode, in which case the app also defaults to raining).
  let rainOn = true
  try {
    rainOn = window.localStorage.getItem('textscreen.rain') !== 'off'
  } catch {
    // keep the default-on preference
  }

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
    rainInk += (line.slice(1, cols - 1).match(rainGlyph) || []).length
  })

  return {
    cols,
    rows: rows.length,
    rainOn,
    rainInk,
    badFrameRows,
    frameIntegrity,
    widthMismatch,
    violations,
  }
}

const reporter = createReporter('inspect-border')
const check = (label, result) => {
  const problems = []
  if (result.error) {
    problems.push(result.error)
  } else {
    if (result.badFrameRows) problems.push(`badFrameRows=${result.badFrameRows}`)
    if (result.frameIntegrity) {
      problems.push(`frameIntegrity=${result.frameIntegrity}`)
    }
    if (result.widthMismatch) {
      problems.push(`widthMismatch=${result.widthMismatch}`)
    }
    if (result.rows < 7 || result.cols < 7) {
      problems.push(`grid too small (${result.cols}x${result.rows})`)
    }
    if (result.rainOn && !(result.rainInk > 0)) {
      problems.push('rainInk=0 while rain preference is on')
    }
  }
  const summary = {
    cols: result.cols,
    rows: result.rows,
    rainOn: result.rainOn,
    rainInk: result.rainInk,
    badFrameRows: result.badFrameRows,
    frameIntegrity: result.frameIntegrity,
    widthMismatch: result.widthMismatch,
    ...(result.error ? { error: result.error } : {}),
  }
  reporter.check(label, problems, { summary, details: result.violations ?? [] })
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
    // rendering frame before probing. When the stored preference is off there
    // is no rain to wait for; the check then skips the rainInk > 0 requirement.
    const rainOn = await p.evaluate(() => {
      try {
        return window.localStorage.getItem('textscreen.rain') !== 'off'
      } catch {
        return true
      }
    })
    if (rainOn) {
      try {
        await p.waitForFunction(
          ({ hostSelector, rowSelector }) => {
            const host = document.querySelector(hostSelector)
            const rows = host ? [...host.querySelectorAll(rowSelector)] : []
            return rows.some((row) => /[|·~]/.test(row.textContent.slice(1, -1)))
          },
          { timeout: RAIN_WAIT_TIMEOUT_MS },
          args,
        )
      } catch {
        // No ink appeared within the wait; the check below reports it as FAIL.
      }
    }
    await waitFrames(p, 2)
    const beforeResize = await p.evaluate(probe, args)
    check('static 390px', beforeResize)

    await p.setViewport({ width: 300, height: 844 })
    // Settle once the grid has re-measured to the narrower column count.
    const priorCols = beforeResize.cols
    let resized = true
    try {
      await p.waitForFunction(
        ({ hostSelector, rowSelector, oldCols }) => {
          const host = document.querySelector(hostSelector)
          const row = host?.querySelector(rowSelector)
          return !!row && row.textContent.length > 0 && row.textContent.length !== oldCols
        },
        { timeout: RESIZE_TIMEOUT_MS },
        { ...args, oldCols: priorCols },
      )
    } catch {
      resized = false
      const afterResize = await p.evaluate(probe, args)
      check('after resize 300px', {
        ...afterResize,
        error: `resize to 300px did not change column count within ${RESIZE_TIMEOUT_MS}ms (cols=${afterResize.cols}, was ${priorCols})`,
      })
    }
    if (resized) {
      await waitFrames(p, 2)
      check('after resize 300px', await p.evaluate(probe, args))

      // Let the rain run across the resized grid to catch stale-column drops.
      await waitFrames(p, 45)
      check('after resize + 45 frames', await p.evaluate(probe, args))
    }

    await p.screenshot({
      path: shotPath,
      clip: { x: 0, y: 0, width: 300, height: 500 },
    })
    console.log(`screenshot: ${shotPath}`)
  } finally {
    await p.close()
  }
})

reporter.summary()
