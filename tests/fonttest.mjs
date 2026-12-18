// Font alignment probe: screenshots the home screen at desktop and mobile
// sizes and audits the per-glyph canvas advance ratio using the grid host's
// computed font family/size (1.000 = every grid glyph shares the "0" cell
// width; anything else = that glyph falls back). Also requires the grid's own
// font family (the first family in --font-grid-mono / the host's computed
// stack) to be among the loaded document fonts, not just "some" font. Fails
// (non-zero exit) on wrong font metrics, horizontal overflow, or a missing
// grid font.
// Dev-only dependency (never a site dependency):
//   npm install --no-save puppeteer-core
//   node tests/fonttest.mjs [url]   (default http://localhost:3000/)
// Requires Chrome; shots land in os.tmpdir()/fonttest-*.png.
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
const GLYPHS = ['0', '═', '║', '╔', '╗', '╚', '╝', '│', '·', '›', '→', '~', '|', '+', '-', 'A', 'z']
const RATIO_TOLERANCE = 0.01
const SIZES = [
  ['desktop', 1440, 900, 1],
  ['mobile', 390, 844, 3],
]
const shotPathFor = (name) => join(tmpdir(), `fonttest-${name}.png`)
const shotPaths = SIZES.map(([name]) => shotPathFor(name))

const reporter = createReporter('fonttest')

await withBrowser(async (b) => {
  for (const [index, [name, width, height, dsf]] of SIZES.entries()) {
    const p = await b.newPage()
    try {
      const shotPath = shotPaths[index]
      await p.setViewport({ width, height, deviceScaleFactor: dsf })
      await p.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
      await waitForGridReady(p, { timeout: 30000 })
      await p.evaluate(() => document.fonts.ready)
      await waitFrames(p, 2)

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
          const stripQuotes = (value) => value.trim().replace(/^["']|["']$/g, '')
          const gridFontVar = getComputedStyle(document.documentElement)
            .getPropertyValue('--font-grid-mono')
            .trim()
          // The shipped grid font is the first family of the computed stack;
          // system fallbacks later in the stack are not @font-face entries.
          const gridFamily = stripQuotes(stack.split(',')[0] ?? '')
          if (!gridFamily) {
            return {
              error: `grid host has no primary font family (family="${stack}")`,
            }
          }
          const ctx = document.createElement('canvas').getContext('2d')
          if (!ctx) return { error: 'canvas 2d context unavailable' }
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
          const loadedFaces = [...document.fonts].filter(
            (f) => f.status === 'loaded',
          )
          const loaded = loadedFaces.map((f) => `${f.family} ${f.weight}`)
          const loadedFamilies = [
            ...new Set(
              loadedFaces.map((f) => stripQuotes(f.family).toLowerCase()),
            ),
          ]
          const gridFamilyLoaded = loadedFamilies.includes(
            gridFamily.toLowerCase(),
          )
          const overflowRows = rows.filter(
            (row) => row.scrollWidth > host.clientWidth + 1,
          ).length
          const rowTextWidths = rows.map((row) => row.scrollWidth)
          return {
            stack,
            fontSizePx,
            gridFontVar,
            gridFamily,
            loaded,
            loadedFamilies,
            gridFamilyLoaded,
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
        if (!audit.gridFamilyLoaded) {
          failures.push(
            `grid font family ${JSON.stringify(audit.gridFamily)} is not among loaded fonts (loaded: ${audit.loadedFamilies.join(', ') || 'none'})`,
          )
        }
      }

      reporter.check(name, failures)

      try {
        await p.screenshot({ path: shotPath })
      } catch (error) {
        // A screenshot is diagnostic: report the failure but let the font
        // checks and the probe summary/exit code finish normally.
        const message = error instanceof Error ? error.message : String(error)
        console.error(`screenshot failed (${shotPath}): ${message}`)
      }
    } finally {
      await p.close()
    }
  }
})

console.log(`shots: ${shotPaths.join(' ')}`)
reporter.summary()
