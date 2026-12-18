// Title probe: locates the painted screen-title rows and reports the real
// classes and computed opacity of the spans on them. Handles both title forms:
//  - big glyph title: the first bordered BigText box (`╔═══╗ … ╚═══╝`) near the
//    top of the grid; its painted rows are compared cell-for-cell with the
//    wanted title composed from the shipped Gothic glyph font (lowercase,
//    gap 1, pad 2), matching ScreenTitle's default BigText props;
//  - fallback title (narrow screens where no glyph font fits): the uppercase
//    GridText title row near the top of the grid, checked against the wanted
//    title's uppercase text.
// The painted title is also checked against the screen's section aria-label.
// Useful for "why is the title dim?" investigations.
// Dev-only dependency (never a site dependency):
//   npm install --no-save puppeteer-core
//   node tests/inspect-title.mjs [url] [viewportWidth] <expectedTitle>
// defaults: url http://localhost:3000/, width 390. The expected title is
// required for a verdict; without it the probe exits non-zero instead of
// falling back to the section label it is supposed to verify.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  GRID_HOST_SELECTOR,
  GRID_ROW_SELECTOR,
  createReporter,
  urlArg,
  waitForGridReady,
  withBrowser,
} from '../scripts/lib/browser.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const GOTHIC_FONT_PATH = join(HERE, '..', 'src', 'data', 'fonts', 'gothic.ts')
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'

let url
try {
  url = urlArg(process.argv[2])
} catch (error) {
  console.error(error.message)
  process.exit(1)
}
const width = Number(process.argv[3] ?? 390)
if (!Number.isFinite(width) || width <= 0) {
  console.error(`invalid viewport width "${process.argv[3]}"`)
  process.exit(1)
}
const expectedTitle = process.argv[4]
if (!expectedTitle) {
  console.error(
    'missing expectedTitle: usage: node tests/inspect-title.mjs [url] [width] <expectedTitle>',
  )
  process.exit(1)
}

// ScreenTitle anchors the title in the top rows above the screen body
// (TITLE_TOP = 17): the big-glyph border sits at row 1 (row 3 minus pad 2) and
// the fallback GridText title at row 4. Scanning only this top band keeps the
// search from matching body prose further down the page.
const TITLE_ZONE_ROWS = 16

/** Read the shipped Gothic glyph blocks (a plain 52-string array in the TS source). */
function loadGothicFont() {
  const source = readFileSync(GOTHIC_FONT_PATH, 'utf8')
  const rows = Number(source.match(/\brows:\s*(\d+)/)?.[1])
  const block = source.match(/\bglyphs:\s*\[([\s\S]*?)\n\s*\]/)?.[1]
  if (!Number.isInteger(rows) || rows <= 0 || block === undefined) {
    throw new Error(
      `could not read the Gothic glyph table from ${GOTHIC_FONT_PATH}`,
    )
  }
  const glyphs = [...block.matchAll(/"(?:[^"\\]|\\.)*"/g)].map((match) =>
    JSON.parse(match[0]),
  )
  if (glyphs.length !== LETTERS.length) {
    throw new Error(
      `expected ${LETTERS.length} Gothic glyphs, found ${glyphs.length}`,
    )
  }
  return { rows, glyphs }
}

/**
 * Compose the box rows BigText paints for `text` with ScreenTitle's defaults
 * (lowercase glyphs, gap 1, pad 2, bordered). Mirrors composeBigText/ringCells.
 */
function expectedBigTextRows(text, font, { gap = 1, spaceWidth = 5, pad = 2 } = {}) {
  const chars = Array.from(text)
  const blocks = chars.map((char) => {
    const index = LETTERS.indexOf(char.toLowerCase())
    if (index === -1) {
      return Array.from({ length: font.rows }, () => ' '.repeat(spaceWidth))
    }
    return font.glyphs[index].split('\n')
  })
  const lines = []
  for (let r = 0; r < font.rows; r++) {
    let line = ''
    blocks.forEach((block, i) => {
      line += block[r] ?? ''
      if (i < blocks.length - 1) line += ' '.repeat(gap)
    })
    lines.push(line.replace(/\s+$/, ''))
  }
  const sizeCols = Math.max(...lines.map((line) => Array.from(line).length), 0)
  const cellCols = sizeCols + pad * 2
  const blankRow = `║${' '.repeat(cellCols - 2)}║`
  const rowFor = (line) => {
    const len = Array.from(line).length
    const left = ' '.repeat(pad - 1)
    const right = ' '.repeat(cellCols - 1 - (pad + len))
    return `║${left}${line}${right}║`
  }
  return [
    `╔${'═'.repeat(cellCols - 2)}╗`,
    ...Array.from({ length: pad - 1 }, () => blankRow),
    ...lines.map(rowFor),
    ...Array.from({ length: pad - 1 }, () => blankRow),
    `╚${'═'.repeat(cellCols - 2)}╝`,
  ]
}

const expectedBoxRows = expectedBigTextRows(expectedTitle, loadGothicFont())
const reporter = createReporter('inspect-title')

await withBrowser(async (b) => {
  const p = await b.newPage()
  try {
    await p.setViewport({ width, height: 844, deviceScaleFactor: 1 })
    await p.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
    await waitForGridReady(p, { timeout: 30000 })

    const info = await p.evaluate(
      ({
        hostSelector,
        rowSelector,
        wanted,
        expectedBoxRows,
        titleZoneRows,
      }) => {
        const host = document.querySelector(hostSelector)
        if (!host) return { found: false, reason: 'grid host not found' }
        const section = host.closest('section')
        const ariaLabel = section?.getAttribute('aria-label') ?? null
        const rows = [...host.querySelectorAll(rowSelector)]
        if (!rows.length) {
          return {
            found: false,
            reason: 'no painted rows found',
            ariaLabel,
            rowCount: 0,
          }
        }

        const labelMatches =
          ariaLabel !== null &&
          ariaLabel.toLowerCase().includes(wanted.toLowerCase())

        const describeRow = (row, index) => ({
          row: index,
          text: row.textContent.slice(0, 80),
          spans: [...row.children].map((span) => ({
            cls: span.className,
            opacity: getComputedStyle(span).opacity,
            text: span.textContent.slice(0, 30),
          })),
        })

        // Big-text title: bordered box just under the outer frame; its top
        // border is the first row containing `╔`.
        let boxStart = -1
        const scanLimit = Math.min(rows.length, titleZoneRows)
        for (let i = 0; i < scanLimit; i++) {
          if (rows[i].textContent.includes('╔')) {
            boxStart = i
            break
          }
        }
        if (boxStart >= 0) {
          let boxEnd = boxStart + 1
          while (boxEnd < scanLimit && !rows[boxEnd].textContent.includes('╚')) {
            boxEnd += 1
          }
          if (boxEnd >= scanLimit || !rows[boxEnd].textContent.includes('╚')) {
            return {
              found: false,
              reason: `title block has no closing border row (╚) within the first ${titleZoneRows} rows`,
              ariaLabel,
              rowCount: rows.length,
              start: boxStart,
            }
          }
          const boxCol = rows[boxStart].textContent.indexOf('╔')
          const expectedWidth = expectedBoxRows[0].length
          const paintedRows = rows
            .slice(boxStart, boxEnd + 1)
            .map((row) => row.textContent.slice(boxCol, boxCol + expectedWidth))
          const mismatches = []
          if (paintedRows.length !== expectedBoxRows.length) {
            mismatches.push(
              `height ${paintedRows.length} != expected ${expectedBoxRows.length}`,
            )
          }
          const comparable = Math.min(paintedRows.length, expectedBoxRows.length)
          for (let i = 0; i < comparable; i++) {
            if (paintedRows[i] !== expectedBoxRows[i]) {
              mismatches.push(
                `row ${boxStart + i}: ${JSON.stringify(paintedRows[i].slice(0, 80))} != ${JSON.stringify(expectedBoxRows[i].slice(0, 80))}`,
              )
            }
          }
          const titleMatches = mismatches.length === 0
          const problems = []
          if (!titleMatches) {
            problems.push(
              `painted title rows do not match "${wanted}": ${mismatches[0]}`,
            )
          }
          if (!labelMatches) {
            problems.push(
              `section aria-label "${ariaLabel}" does not include title "${wanted}"`,
            )
          }
          const found = titleMatches && labelMatches
          return {
            found,
            reason: found ? null : problems.join('; '),
            kind: 'bigtext',
            ariaLabel,
            wanted,
            boxCol,
            rowCount: rows.length,
            titleRowStart: boxStart,
            titleRowEnd: boxEnd,
            titleMatches,
            labelMatches,
            mismatchCount: mismatches.length,
            paintedMismatches: mismatches.slice(0, 5),
            titleRows: rows
              .slice(boxStart, boxEnd + 1)
              .map((row, offset) => describeRow(row, boxStart + offset)),
          }
        }

        // Fallback title: GridText paints the uppercase title on one row near
        // the top when no glyph font fits the screen width.
        const upper = wanted.toUpperCase()
        let textRow = -1
        for (let i = 0; i < scanLimit; i++) {
          if (rows[i].textContent.includes(upper)) {
            textRow = i
            break
          }
        }
        if (textRow < 0) {
          return {
            found: false,
            reason: `no title found: no ╔ block and no "${upper}" in the first ${titleZoneRows} rows`,
            ariaLabel,
            rowCount: rows.length,
          }
        }
        const titleMatches = rows[textRow].textContent.includes(upper)
        const problems = []
        if (!titleMatches) {
          problems.push(`painted fallback row does not include "${upper}"`)
        }
        if (!labelMatches) {
          problems.push(
            `section aria-label "${ariaLabel}" does not include title "${wanted}"`,
          )
        }
        const found = titleMatches && labelMatches
        return {
          found,
          reason: found ? null : problems.join('; '),
          kind: 'fallback',
          ariaLabel,
          wanted,
          rowCount: rows.length,
          titleRowStart: textRow,
          titleRowEnd: textRow,
          titleMatches,
          labelMatches,
          titleRows: [describeRow(rows[textRow], textRow)],
        }
      },
      {
        hostSelector: GRID_HOST_SELECTOR,
        rowSelector: GRID_ROW_SELECTOR,
        wanted: expectedTitle,
        expectedBoxRows,
        titleZoneRows: TITLE_ZONE_ROWS,
      },
    )

    console.log(JSON.stringify(info, null, 1))
    const problems = info.found ? [] : [info.reason ?? 'title check failed']
    reporter.check('title', problems, {
      summary: {
        kind: info.kind ?? null,
        expectedTitle,
        width,
        ariaLabel: info.ariaLabel ?? null,
        titleRowStart: info.titleRowStart ?? null,
        titleRowEnd: info.titleRowEnd ?? null,
        titleMatches: info.titleMatches ?? false,
        labelMatches: info.labelMatches ?? false,
      },
    })
  } finally {
    await p.close()
  }
})

reporter.summary()
