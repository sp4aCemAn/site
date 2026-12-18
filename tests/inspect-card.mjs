// Mobile framed-card title probe: checks the screen-title handoff on the two
// card routes (/socials, /dotfiles).
//  - At 390px (mobile layout, enough columns for FramedCard) the screen title
//    is painted as the card's uppercase top-rail label inside a complete card
//    box (top and bottom rails plus `║` side rails), and no stray screen title
//    is painted above the card.
//  - At 240px (too narrow for FramedCard, which returns null) the normal
//    ScreenTitle still paints near the top of the grid, either as the bordered
//    BigText glyph box or as the uppercase fallback GridText title.
// Dev-only dependency (never a site dependency):
//   npm install --no-save puppeteer-core
//   node tests/inspect-card.mjs [url]   (default http://localhost:3000/)
// Exits non-zero if any check fails.
import {
  GRID_HOST_SELECTOR,
  GRID_ROW_SELECTOR,
  createReporter,
  urlArg,
  waitFrames,
  waitForGridReady,
  withBrowser,
} from '../scripts/lib/browser.mjs'

const ROUTES = [
  { path: '/socials', title: 'SOCIALS' },
  { path: '/dotfiles', title: 'DOTFILES' },
]
const VIEWPORTS = [
  { width: 390, height: 844, layout: 'card' },
  { width: 240, height: 844, layout: 'title' },
]
// ScreenTitle's top band (same zone as tests/inspect-title.mjs): the BigText
// border sits at row 1 and the uppercase fallback title at row 4.
const TITLE_ZONE_ROWS = 16
// The mobile layout flag flips after mount; wait for the settled title state,
// but turn a missing title into a clear FAIL instead of a generic timeout.
const SETTLE_TIMEOUT_MS = 5000

let url
try {
  url = urlArg(process.argv[2], 'http://localhost:3000/')
} catch (error) {
  console.error(error.message)
  process.exit(1)
}

const pageUrl = (route) =>
  `${url.replace(/\/+$/, '')}/${route.replace(/^\/+/, '')}`

/** Wait predicate: the card's top rail row contains ` TITLE ` between corners. */
const matchesCardRail = ({ hostSelector, rowSelector, title }) => {
  const host = document.querySelector(hostSelector)
  if (!host) return false
  const label = ` ${title} `
  for (const row of host.querySelectorAll(rowSelector)) {
    const text = row.textContent
    const left = text.indexOf('╔')
    if (left < 0) continue
    const right = text.indexOf('╗', left + 1)
    if (right < 0) continue
    if (text.slice(left + 1, right).includes(label)) return true
  }
  return false
}

/** Wait predicate: a bordered glyph box or the uppercase title is in the top band. */
const hasTitleInTopZone = ({
  hostSelector,
  rowSelector,
  title,
  titleZoneRows,
}) => {
  const host = document.querySelector(hostSelector)
  if (!host) return false
  const rows = [...host.querySelectorAll(rowSelector)].slice(
    0,
    titleZoneRows,
  )
  return rows.some((row) => {
    const text = row.textContent
    return (
      text.includes(title) || (text.includes('╔') && text.includes('╗'))
    )
  })
}

/** Verify the card box and its uppercase rail label at the mobile width. */
const probeCard = ({ hostSelector, rowSelector, title }) => {
  const host = document.querySelector(hostSelector)
  if (!host) return { error: 'grid host not found' }
  const rows = [...host.querySelectorAll(rowSelector)].map(
    (row) => row.textContent,
  )
  if (!rows.length) return { error: 'no painted rows found' }

  const label = ` ${title} `
  let railRow = -1
  let left = -1
  let right = -1
  for (let i = 0; i < rows.length; i++) {
    const line = rows[i]
    const l = line.indexOf('╔')
    if (l < 0) continue
    const r = line.indexOf('╗', l + 1)
    if (r < 0) continue
    if (line.slice(l + 1, r).includes(label)) {
      railRow = i
      left = l
      right = r
      break
    }
  }

  if (railRow < 0) {
    return {
      error: `no card top rail row contains "${label.trim()}" between ╔ and ╗`,
      rowCount: rows.length,
      violations: [],
    }
  }

  const problems = []
  const violations = []
  const interior = rows[railRow].slice(left + 1, right)
  const titleInRail = interior.includes(label)
  if (!titleInRail) problems.push(`top rail interior missing "${label}"`)
  if (!/^[═\s]*$/.test(interior.replace(label, ''))) {
    problems.push(
      `top rail has unexpected glyphs around the label: ${JSON.stringify(interior.slice(0, 80))}`,
    )
  }

  let bottomRow = -1
  for (let i = railRow + 1; i < rows.length; i++) {
    if (rows[i][left] === '╚' && rows[i][right] === '╝') {
      bottomRow = i
      break
    }
  }
  if (bottomRow < 0) {
    problems.push('no bottom rail (╚...╝) aligned with the card top rail')
  }

  let railBreaks = 0
  if (bottomRow > railRow) {
    for (let i = railRow + 1; i < bottomRow; i++) {
      const line = rows[i] ?? ''
      if (line[left] !== '║' || line[right] !== '║') {
        railBreaks += 1
        if (violations.length < 10) {
          violations.push(
            `row ${i}: missing card side rail at columns ${left}/${right}`,
          )
        }
      }
    }
  }
  if (railBreaks) problems.push(`card side rails broken on ${railBreaks} row(s)`)

  const strayTitleRows = []
  for (let i = 0; i < railRow; i++) {
    if (rows[i].includes('╔') || rows[i].includes(title)) strayTitleRows.push(i)
  }
  if (strayTitleRows.length) {
    problems.push(
      `screen title still painted above the card at row(s) ${strayTitleRows.join(', ')}`,
    )
  }

  return {
    problems,
    violations,
    titleInRail,
    cardPainted: bottomRow > railRow && railBreaks === 0,
    rowCount: rows.length,
    railRow,
    bottomRow,
    railCol: left,
    railRight: right,
    cardCols: right - left + 1,
    railInterior: interior.slice(0, 80),
    railBreaks,
  }
}

/** Verify the normal ScreenTitle is painted near the top at the narrow width. */
const probeFallbackTitle = ({
  hostSelector,
  rowSelector,
  title,
  titleZoneRows,
}) => {
  const host = document.querySelector(hostSelector)
  if (!host) return { error: 'grid host not found' }
  const rows = [...host.querySelectorAll(rowSelector)].map(
    (row) => row.textContent,
  )
  if (!rows.length) return { error: 'no painted rows found' }

  const scanLimit = Math.min(rows.length, titleZoneRows)
  let boxStart = -1
  for (let i = 0; i < scanLimit; i++) {
    const line = rows[i]
    if (line.includes('╔') && line.includes('╗')) {
      boxStart = i
      break
    }
  }
  if (boxStart >= 0) {
    const left = rows[boxStart].indexOf('╔')
    const right = rows[boxStart].indexOf('╗')
    let boxEnd = -1
    for (let i = boxStart + 1; i < scanLimit; i++) {
      if (rows[i][left] === '╚' && rows[i][right] === '╝') {
        boxEnd = i
        break
      }
    }
    if (boxEnd < 0) {
      return {
        error: `title block has no closing border row (╚) within the first ${titleZoneRows} rows`,
        rowCount: rows.length,
        violations: [],
      }
    }
    const hasGlyphs = rows
      .slice(boxStart + 1, boxEnd)
      .some((line) => /[^\s║]/.test(line.slice(left + 1, right)))
    if (!hasGlyphs) {
      return {
        error: 'bordered title box has no painted glyphs',
        rowCount: rows.length,
        violations: [],
      }
    }
    return {
      problems: [],
      kind: 'bigtext',
      rowCount: rows.length,
      titleRowStart: boxStart,
      titleRowEnd: boxEnd,
      boxCol: left,
      boxCols: right - left + 1,
      titleInTopZone: true,
    }
  }

  let textRow = -1
  for (let i = 0; i < scanLimit; i++) {
    if (rows[i].includes(title)) {
      textRow = i
      break
    }
  }
  if (textRow < 0) {
    return {
      error: `no title found: no ╔...╗ box and no "${title}" in the first ${titleZoneRows} rows`,
      rowCount: rows.length,
      violations: [],
    }
  }
  return {
    problems: [],
    kind: 'text',
    rowCount: rows.length,
    titleRowStart: textRow,
    titleRowEnd: textRow,
    titleInTopZone: true,
  }
}

const reporter = createReporter('inspect-card')

await withBrowser(async (b) => {
  for (const route of ROUTES) {
    const target = pageUrl(route.path)
    for (const viewport of VIEWPORTS) {
      const p = await b.newPage()
      try {
        await p.setViewport({
          width: viewport.width,
          height: viewport.height,
          deviceScaleFactor: 1,
        })
        await p.goto(target, { waitUntil: 'networkidle0', timeout: 60000 })
        await waitForGridReady(p, { timeout: 30000 })
        await p.evaluate(() => document.fonts.ready)

        const args = {
          hostSelector: GRID_HOST_SELECTOR,
          rowSelector: GRID_ROW_SELECTOR,
          title: route.title,
          titleZoneRows: TITLE_ZONE_ROWS,
        }
        const settled =
          viewport.layout === 'card' ? matchesCardRail : hasTitleInTopZone
        try {
          await p.waitForFunction(settled, { timeout: SETTLE_TIMEOUT_MS }, args)
        } catch {
          // Settled title state never arrived; the probe reports it as FAIL.
        }
        await waitFrames(p, 2)

        if (viewport.layout === 'card') {
          const result = await p.evaluate(probeCard, args)
          const problems = result.error ? [result.error] : result.problems
          reporter.check(
            `${route.path} ${viewport.width}px card rail title`,
            problems,
            {
              summary: {
                expectedTitle: route.title,
                mode: 'card-rail',
                width: viewport.width,
                rowCount: result.rowCount ?? null,
                railRow: result.railRow ?? null,
                bottomRow: result.bottomRow ?? null,
                cardCols: result.cardCols ?? null,
                titleInRail: result.titleInRail ?? false,
                cardPainted: result.cardPainted ?? false,
              },
              details: result.violations ?? [],
            },
          )
        } else {
          const result = await p.evaluate(probeFallbackTitle, args)
          const problems = result.error ? [result.error] : result.problems
          reporter.check(
            `${route.path} ${viewport.width}px fallback title`,
            problems,
            {
              summary: {
                expectedTitle: route.title,
                mode: 'fallback-title',
                width: viewport.width,
                kind: result.kind ?? null,
                rowCount: result.rowCount ?? null,
                titleRowStart: result.titleRowStart ?? null,
                titleRowEnd: result.titleRowEnd ?? null,
                titleInTopZone: result.titleInTopZone ?? false,
              },
              details: result.violations ?? [],
            },
          )
        }
      } finally {
        await p.close()
      }
    }
  }
})

reporter.summary()
