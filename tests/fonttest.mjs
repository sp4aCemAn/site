// Font alignment probe: screenshots the home screen at desktop and mobile
// sizes and audits the per-glyph canvas advance ratio using the grid host's
// computed font family/size (1.000 = every grid glyph shares the "0" cell
// width; anything else = that glyph falls back). Fails (non-zero exit) on
// wrong font metrics or horizontal overflow.
// Dev-only dependency (never a site dependency):
//   npm install --no-save puppeteer-core
//   node tests/fonttest.mjs [url]   (default http://localhost:3000/)
// Requires Chrome; shots land in /tmp/fonttest-*.png.
import {
  GRID_HOST_SELECTOR,
  GRID_ROW_SELECTOR,
  waitForGridReady,
  withBrowser,
} from '../scripts/lib/browser.mjs'

const url = process.argv[2] ?? 'http://localhost:3000/'
const GLYPHS = ['0', '═', '║', '╔', '╗', '╚', '╝', '│', '·', '›', '→', '~', '|', '+', '-', 'A', 'z']
const RATIO_TOLERANCE = 0.01
const SIZES = [
  ['desktop', 1440, 900, 1],
  ['mobile', 390, 844, 3],
]

let passed = 0
let failed = 0

await withBrowser(async (b) => {
  for (const [name, width, height, dsf] of SIZES) {
    const p = await b.newPage()
    try {
      await p.setViewport({ width, height, deviceScaleFactor: dsf })
      await p.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
      await waitForGridReady(p, { timeout: 30000 })
      await p.evaluate(() => document.fonts.ready)
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      )

      const audit = await p.evaluate(
        ({ hostSelector, rowSelector, glyphs }) => {
          const host = document.querySelector(hostSelector)
          if (!host) return { error: 'grid host not found' }
          const rows = [...host.querySelectorAll(rowSelector)]
          if (!rows.length) return { error: 'no painted rows found' }
          const gridStyle = getComputedStyle(host)
          const stack = gridStyle.fontFamily
          const fontSizePx = Number.parseFloat(gridStyle.fontSize)
          if (!stack || !Number.isFinite(fontSizePx) || fontSizePx <= 0) {
            return {
              error: `invalid host computed font (family="${stack}", size="${gridStyle.fontSize}")`,
            }
          }
          const ctx = document.createElement('canvas').getContext('2d')
          ctx.font = `${fontSizePx}px ${stack}`
          const zero = ctx.measureText('0').width
          if (!(zero > 0)) {
            return { error: `canvas measured zero cell width for font "${stack}"` }
          }
          const ratios = Object.fromEntries(
            glyphs.map((g) => [
              g,
              +Number(ctx.measureText(g).width / zero).toFixed(3),
            ]),
          )
          const loaded = [...document.fonts]
            .filter((f) => f.status === 'loaded')
            .map((f) => `${f.family} ${f.weight}`)
          const overflowRows = rows.filter(
            (row) => row.scrollWidth > host.clientWidth + 1,
          ).length
          const rowTextWidths = rows.map((row) => row.scrollWidth)
          return {
            stack,
            fontSizePx,
            loaded,
            charWidth: +zero.toFixed(3),
            ratios,
            rows: rows.length,
            rowTextWidth: Math.max(...rowTextWidths),
            hostWidth: host.clientWidth,
            overflowRows,
            overflow: overflowRows > 0 || host.scrollWidth > host.clientWidth + 1,
          }
        },
        {
          hostSelector: GRID_HOST_SELECTOR,
          rowSelector: GRID_ROW_SELECTOR,
          glyphs: GLYPHS,
        },
      )

      console.log(`--- ${name} (${width}x${height} dsf ${dsf}) ---`)
      console.log(JSON.stringify(audit))

      const failures = []
      if (audit.error) {
        failures.push(audit.error)
      } else {
        const badRatios = Object.entries(audit.ratios).filter(
          ([, ratio]) => Math.abs(ratio - 1) > RATIO_TOLERANCE,
        )
        if (badRatios.length) {
          failures.push(
            `glyph advance ratios off 1.000: ${badRatios
              .map(([glyph, ratio]) => `${JSON.stringify(glyph)}=${ratio}`)
              .join(', ')}`,
          )
        }
        if (audit.overflow) {
          failures.push(
            `horizontal overflow: ${audit.overflowRows} row(s), grid ${audit.rowTextWidth}px > host ${audit.hostWidth}px`,
          )
        }
        if (!audit.loaded.length) failures.push('no document fonts loaded')
      }

      if (failures.length) {
        failed += 1
        console.error(`FAIL ${name}: ${failures.join('; ')}`)
      } else {
        passed += 1
        console.log(`PASS ${name}`)
      }

      await p.screenshot({ path: `/tmp/fonttest-${name}.png` })
    } finally {
      await p.close()
    }
  }
})

console.log('shots: /tmp/fonttest-desktop.png /tmp/fonttest-mobile.png')
console.log(`fonttest: ${passed} passed, ${failed} failed`)
if (failed > 0) process.exitCode = 1
