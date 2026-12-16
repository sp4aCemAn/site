// Title probe: locates the painted screen-title rows and reports the real
// classes and computed opacity of the spans on them. Handles both title forms:
//  - big glyph title: the first bordered BigText box (`╔═══╗ … ╚═══╝`) near the
//    top of the grid;
//  - fallback title (narrow screens where no glyph font fits): the uppercase
//    GridText title row near the top of the grid.
// Useful for "why is the title dim?" investigations.
// Dev-only dependency (never a site dependency):
//   npm install --no-save puppeteer-core
//   node tests/inspect-title.mjs [url] [viewportWidth] [expectedTitle]
// defaults: url http://localhost:3000/, width 390, expectedTitle from the
// screen's <section aria-label="site — title">. If an expected title is given
// (or readable from the section label), it must match the screen label.
import {
  GRID_HOST_SELECTOR,
  GRID_ROW_SELECTOR,
  waitForGridReady,
  withBrowser,
} from '../scripts/lib/browser.mjs'

const url = process.argv[2] ?? 'http://localhost:3000/'
const width = Number(process.argv[3] ?? 390)
const expectedTitleArg = process.argv[4] ?? null
if (!Number.isFinite(width) || width <= 0) {
  console.error(`invalid viewport width "${process.argv[3]}"`)
  process.exit(1)
}

let failed = false

await withBrowser(async (b) => {
  const p = await b.newPage()
  try {
    await p.setViewport({ width, height: 844, deviceScaleFactor: 1 })
    await p.goto(url, { waitUntil: 'networkidle0', timeout: 60000 })
    await waitForGridReady(p, { timeout: 30000 })

    const info = await p.evaluate(
      ({ hostSelector, rowSelector, expectedTitle }) => {
        const host = document.querySelector(hostSelector)
        if (!host) return { found: false, reason: 'grid host not found' }
        const section = host.closest('section')
        const ariaLabel = section?.getAttribute('aria-label') ?? null
        const labelTitle = ariaLabel?.includes('—')
          ? ariaLabel.split('—').slice(1).join('—').trim()
          : ariaLabel
        const rows = [...host.querySelectorAll(rowSelector)]
        if (!rows.length) {
          return {
            found: false,
            reason: 'no painted rows found',
            ariaLabel,
            rowCount: 0,
          }
        }

        const wanted =
          expectedTitle ??
          (labelTitle && labelTitle !== 'null' ? labelTitle : null)
        const matchesLabel =
          !wanted ||
          (ariaLabel !== null &&
            ariaLabel.toLowerCase().includes(wanted.toLowerCase()))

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
        const scanLimit = Math.min(rows.length, 40)
        for (let i = 0; i < scanLimit; i++) {
          if (rows[i].textContent.includes('╔')) {
            boxStart = i
            break
          }
        }
        if (boxStart >= 0) {
          let boxEnd = boxStart
          const maxRows = Math.min(rows.length - 1, boxStart + 30)
          while (boxEnd < maxRows && !rows[boxEnd].textContent.includes('╚')) {
            boxEnd += 1
          }
          if (!rows[boxEnd].textContent.includes('╚')) {
            return {
              found: false,
              reason: 'title block has no closing border row (╚)',
              ariaLabel,
              rowCount: rows.length,
              start: boxStart,
            }
          }
          return {
            found: matchesLabel,
            reason: matchesLabel
              ? null
              : `section aria-label "${ariaLabel}" does not include title "${wanted}"`,
            kind: 'bigtext',
            ariaLabel,
            rowCount: rows.length,
            titleRowStart: boxStart,
            titleRowEnd: boxEnd,
            titleRows: rows
              .slice(boxStart, boxEnd + 1)
              .map((row, offset) => describeRow(row, boxStart + offset)),
          }
        }

        // Fallback title: GridText paints the uppercase title on one row near
        // the top when no glyph font fits the screen width.
        if (!wanted) {
          return {
            found: false,
            reason:
              'no bordered title block (╔) found and no title available to locate fallback text',
            ariaLabel,
            rowCount: rows.length,
          }
        }
        const upper = wanted.toUpperCase()
        let textRow = -1
        const textScanLimit = Math.min(rows.length, 20)
        for (let i = 0; i < textScanLimit; i++) {
          if (rows[i].textContent.includes(upper)) {
            textRow = i
            break
          }
        }
        if (textRow < 0) {
          return {
            found: false,
            reason: `no title found: no ╔ block and no "${upper}" in the first 20 rows`,
            ariaLabel,
            rowCount: rows.length,
          }
        }
        return {
          found: matchesLabel,
          reason: matchesLabel
            ? null
            : `section aria-label "${ariaLabel}" does not include title "${wanted}"`,
          kind: 'fallback',
          ariaLabel,
          rowCount: rows.length,
          titleRowStart: textRow,
          titleRowEnd: textRow,
          titleRows: [describeRow(rows[textRow], textRow)],
        }
      },
      {
        hostSelector: GRID_HOST_SELECTOR,
        rowSelector: GRID_ROW_SELECTOR,
        expectedTitle: expectedTitleArg,
      },
    )

    console.log(JSON.stringify(info, null, 1))
    if (!info.found) {
      failed = true
      console.error(`inspect-title: FAIL — ${info.reason}`)
    }
  } finally {
    await p.close()
  }
})

if (failed) process.exitCode = 1
