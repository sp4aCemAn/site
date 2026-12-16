// Shared puppeteer-core boilerplate for the dev-only browser probes.
// puppeteer-core is never a site dependency:
//   npm install --no-save puppeteer-core
import { existsSync } from 'node:fs'
import puppeteer from 'puppeteer-core'

// The painted grid host: RainScreen sets inline font-family/line-height styles.
export const GRID_HOST_SELECTOR =
  'div[style*="font-family"][style*="monospace"]'

// Painted row divs are direct children of the host with `whitespace-pre`.
// The host also contains real control DOM (buttons/links) and embeds, so never
// use bare `host.children` when dumping or measuring rows.
export const GRID_ROW_SELECTOR = ':scope > div.whitespace-pre'

const CHROME_CANDIDATES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
]

export function chromePath() {
  const override = process.env.CHROME_PATH
  if (override) {
    if (!existsSync(override)) {
      throw new Error(`CHROME_PATH does not exist: ${override}`)
    }
    return override
  }
  const found = CHROME_CANDIDATES.find((candidate) => existsSync(candidate))
  if (!found) {
    throw new Error(
      `No Chrome/Chromium found. Install one or set CHROME_PATH (looked at: ${CHROME_CANDIDATES.join(', ')})`,
    )
  }
  return found
}

export function launchBrowser() {
  return puppeteer.launch({
    executablePath: chromePath(),
    headless: true,
  })
}

/** Launch Chrome, run `fn(browser)`, and always close the browser afterwards. */
export async function withBrowser(fn) {
  const browser = await launchBrowser()
  try {
    return await fn(browser)
  } finally {
    await browser.close()
  }
}

/** Wait until the painted grid exists and has at least `minRows` row divs. */
export async function waitForGridReady(
  page,
  { timeout = 60000, minRows = 5 } = {},
) {
  await page.waitForFunction(
    (hostSelector, rowSelector, minimum) => {
      const host = document.querySelector(hostSelector)
      if (!host) return false
      return host.querySelectorAll(rowSelector).length >= minimum
    },
    { timeout },
    GRID_HOST_SELECTOR,
    GRID_ROW_SELECTOR,
    minRows,
  )
}

/** Wait for `frames` animation frames (a rendering-driven settle). */
export function waitFrames(page, frames = 2) {
  return page.evaluate(
    (count) =>
      new Promise((resolve) => {
        let remaining = count
        const step = () => {
          remaining -= 1
          if (remaining <= 0) resolve()
          else requestAnimationFrame(step)
        }
        requestAnimationFrame(step)
      }),
    frames,
  )
}
