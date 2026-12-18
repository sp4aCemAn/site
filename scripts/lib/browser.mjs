// Shared puppeteer-core boilerplate for the dev-only browser probes.
// puppeteer-core is never a site dependency:
//   npm install --no-save puppeteer-core
import { accessSync, constants, statSync } from 'node:fs'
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

/** True for an existing regular file that the current user can execute. */
function isExecutableFile(path) {
  try {
    if (!statSync(path).isFile()) return false
    accessSync(path, constants.X_OK)
    return true
  } catch {
    return false
  }
}

export function chromePath() {
  const override = process.env.CHROME_PATH
  if (override) {
    let stats
    try {
      stats = statSync(override)
    } catch {
      throw new Error(`CHROME_PATH does not exist: ${override}`)
    }
    if (!stats.isFile()) {
      throw new Error(`CHROME_PATH is not a file: ${override}`)
    }
    try {
      accessSync(override, constants.X_OK)
    } catch {
      throw new Error(`CHROME_PATH is not executable: ${override}`)
    }
    return override
  }
  const found = CHROME_CANDIDATES.find(isExecutableFile)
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

/**
 * Resolve a probe's URL argument. Only `http(s)://` targets are accepted;
 * an omitted argument falls back to the local dev server.
 */
export function urlArg(value, fallback = 'http://localhost:3000/') {
  const raw = value ?? fallback
  let parsed
  try {
    parsed = new URL(raw)
  } catch {
    throw new Error(`invalid URL "${raw}": expected an http(s):// URL`)
  }
  if (
    (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
    !/^https?:\/\//i.test(raw)
  ) {
    throw new Error(`unsupported URL "${raw}": expected an http(s):// URL`)
  }
  return raw
}

/**
 * Shared PASS/FAIL check reporter for the browser probes. Each `check()` prints
 * one PASS or FAIL line (with optional JSON summary and indented details), and
 * `summary()` prints `<name>: N passed, M failed` and sets a non-zero exit code
 * when any check failed.
 */
export function createReporter(name) {
  let passed = 0
  let failed = 0

  const check = (label, problems = [], { summary, details = [] } = {}) => {
    const list = (Array.isArray(problems) ? problems : [problems]).filter(Boolean)
    const suffix = summary === undefined ? '' : `: ${JSON.stringify(summary)}`
    if (list.length) {
      failed += 1
      console.error(`FAIL ${label}${suffix || `: ${list.join('; ')}`}`)
      if (suffix) console.error(`  problems: ${list.join('; ')}`)
      for (const detail of details) console.error(`  ${detail}`)
    } else {
      passed += 1
      console.log(`PASS ${label}${suffix}`)
    }
  }

  return {
    check,
    summary() {
      console.log(`${name}: ${passed} passed, ${failed} failed`)
      if (failed > 0) process.exitCode = 1
      return failed
    },
    get passed() {
      return passed
    },
    get failed() {
      return failed
    },
  }
}
