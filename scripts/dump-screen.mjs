// Snapshot the painted screen:
//   rain off -> structure only (frame, title, boxes, prose)
//   rain on  -> ink statistics for the falling glyphs
// Dev-only dependency (never a site dependency):
//   npm install --no-save puppeteer-core
//   node scripts/dump-screen.mjs [url] [out.txt]
// url defaults to http://localhost:3470/ (Next dev's usual port); pass an
// explicit URL when the dev server runs elsewhere, e.g. http://localhost:3000/.
import { writeFileSync } from 'node:fs'
import {
  GRID_HOST_SELECTOR,
  GRID_ROW_SELECTOR,
  waitForGridReady,
  withBrowser,
} from './lib/browser.mjs'

const [url, out] = [
  process.argv[2] ?? 'http://localhost:3470/',
  process.argv[3] ?? 'dump.txt',
]

await withBrowser(async (b) => {
  const p = await b.newPage()
  try {
    await p.setViewport({ width: 1200, height: 800 })

    // Rain preference lives in localStorage (`textscreen.rain`), read on load.
    // Set it before each navigation instead of driving the MENU -> RAIN button,
    // which only exists after MENU is opened.
    const load = async (rainOn) => {
      await p.goto(url, { waitUntil: 'load', timeout: 60000 })
      await p.evaluate((on) => {
        window.localStorage.setItem('textscreen.rain', on ? 'on' : 'off')
      }, rainOn)
      await p.reload({ waitUntil: 'load', timeout: 60000 })
      await waitForGridReady(p)
    }

    const rowsText = () =>
      p.evaluate(
        ({ hostSelector, rowSelector }) => {
          const host = document.querySelector(hostSelector)
          if (!host) throw new Error('grid host not found')
          const rows = [...host.querySelectorAll(rowSelector)]
          return rows.map((el) => el.textContent).join('\n')
        },
        { hostSelector: GRID_HOST_SELECTOR, rowSelector: GRID_ROW_SELECTOR },
      )

    // Rain off: stable structure only.
    await load(false)
    await p.evaluate(
      () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )
    const text = await rowsText()
    writeFileSync(out, text + '\n')

    // Rain on: how much ink is falling. Wait for drops to enter the grid.
    await load(true)
    await p.waitForFunction(
      ({ hostSelector, rowSelector }) => {
        const host = document.querySelector(hostSelector)
        if (!host) return false
        return [...host.querySelectorAll(rowSelector)].some((row) =>
          /[|·~]/.test(row.textContent.slice(1, -1)),
        )
      },
      { timeout: 10000 },
      { hostSelector: GRID_HOST_SELECTOR, rowSelector: GRID_ROW_SELECTOR },
    )
    await p.evaluate(
      () =>
        new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    )

    const ink = await p.evaluate(
      ({ hostSelector, rowSelector }) => {
        const host = document.querySelector(hostSelector)
        if (!host) throw new Error('grid host not found')
        const rows = [...host.querySelectorAll(rowSelector)]
        const spans = rows.flatMap((row) => [...row.querySelectorAll('span')])
        const joined = rows.map((row) => row.textContent).join('')
        const rainOn =
          window.localStorage.getItem('textscreen.rain') !== 'off'
        return {
          rainOn,
          rows: rows.length,
          spans: spans.length,
          classes: new Set(spans.map((span) => span.className.trim())).size,
          ink: (joined.match(/[|·~]/g) || []).length,
        }
      },
      { hostSelector: GRID_HOST_SELECTOR, rowSelector: GRID_ROW_SELECTOR },
    )
    console.log(out, JSON.stringify(ink))
  } finally {
    await p.close()
  }
})
