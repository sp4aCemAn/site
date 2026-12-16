// Measure painted-screen cost under CPU throttling (a stand-in for slower boxes).
// Dev-only dependency (never a site dependency):
//   npm install --no-save puppeteer-core
//   node scripts/perf.mjs [url] [throttle]
// url defaults to http://localhost:3470/; throttle defaults to 6 (>= 1).
//
// What is actually measured:
//  - rAF cadence: real frame intervals while the rain is running (median/p95/max
//    and dropped-frame count), not MutationObserver callback gaps (which mostly
//    reflect the 80 ms setInterval paint cadence).
//  - Long Animation Frame entries (> 50 ms frames): count, total/max duration and
//    the script vs style/layout split where Chrome reports them.
//  - CDP Performance metric deltas over the window: main-thread TaskDuration,
//    ScriptDuration, LayoutDuration, RecalcStyleDuration (summed across the
//    measurement window; true paint/raster time is not exposed by this API).
//  - DOM activity on painted row divs only (controls/embeds excluded).
import {
  GRID_HOST_SELECTOR,
  GRID_ROW_SELECTOR,
  waitForGridReady,
  withBrowser,
} from './lib/browser.mjs'

const url = process.argv[2] ?? 'http://localhost:3470/'
const rawThrottle = process.argv[3] ?? '6'
const throttle = Number(rawThrottle)
if (!Number.isFinite(throttle) || throttle < 1 || throttle > 100) {
  console.error(
    `invalid throttle "${rawThrottle}": expected a number between 1 and 100 (e.g. 4 or 20)`,
  )
  process.exit(1)
}

const round = (value, digits = 1) => {
  if (value === null || !Number.isFinite(value)) return null
  const p = 10 ** digits
  return Math.round(value * p) / p
}

const metricMap = (metrics) =>
  Object.fromEntries(metrics.metrics.map(({ name, value }) => [name, value]))

await withBrowser(async (b) => {
  const p = await b.newPage()
  try {
    const cdp = await p.createCDPSession()
    await p.setViewport({ width: 1200, height: 800 })

    await p.goto(url, { waitUntil: 'load', timeout: 120000 })
    await waitForGridReady(p, { timeout: 60000 })
    // Throttle only once loaded, so the measurement is app work, not page load.
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle })
    await cdp.send('Performance.enable')

    // Warm up after throttling so one-off layout/font work is not counted.
    await p.evaluate(
      () =>
        new Promise((resolve) => setTimeout(resolve, 1500)),
    )

    const before = metricMap(await cdp.send('Performance.getMetrics'))

    const sample = await p.evaluate(
      async ({ hostSelector, rowSelector, windowMs }) => {
        const host = document.querySelector(hostSelector)
        if (!host) throw new Error('grid host not found')
        const rows = [...host.querySelectorAll(rowSelector)]
        if (!rows.length) throw new Error('no painted rows found')

        const loaf = []
        let loafSupported = false
        let loafObserver = null
        try {
          loafObserver = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              const scripts = Array.isArray(entry.scripts) ? entry.scripts : []
              const scriptMs = scripts.reduce(
                (sum, script) => sum + (script.duration || 0),
                0,
              )
              const styleLayoutMs =
                entry.styleAndLayoutStart > 0
                  ? entry.startTime + entry.duration - entry.styleAndLayoutStart
                  : 0
              loaf.push({
                duration: entry.duration,
                scriptMs,
                styleLayoutMs: Math.max(0, styleLayoutMs),
                blockingMs: entry.blockingDuration || 0,
              })
            }
          })
          loafObserver.observe({ entryTypes: ['long-animation-frame'] })
          loafSupported = true
        } catch {
          // Older Chrome: fall back to rAF + CDP metrics only.
        }

        // Count repaint bursts on painted rows only, not on control DOM.
        let mutationBatches = 0
        const mo = new MutationObserver(() => {
          mutationBatches += 1
        })
        for (const row of rows) {
          mo.observe(row, { subtree: true, childList: true, characterData: true })
        }

        const rafGaps = []
        const started = performance.now()
        let frames = 0
        let last = null
        await new Promise((resolve) => {
          const tick = (now) => {
            if (last !== null) rafGaps.push(now - last)
            last = now
            frames += 1
            if (now - started >= windowMs) resolve()
            else requestAnimationFrame(tick)
          }
          requestAnimationFrame(tick)
        })
        const elapsedMs = performance.now() - started

        mo.disconnect()
        loafObserver?.disconnect()

        rafGaps.sort((a, z) => a - z)
        const percentile = (values, q) =>
          values.length
            ? values[Math.min(values.length - 1, Math.floor(values.length * q))]
            : null
        const droppedFrames = rafGaps.filter((gap) => gap > 25).length
        const spans = rows.reduce(
          (sum, row) => sum + row.querySelectorAll('span').length,
          0,
        )

        return {
          elapsedMs,
          rows: rows.length,
          spans,
          mutationBatches,
          frames,
          medianFrameMs: percentile(rafGaps, 0.5),
          p95FrameMs: percentile(rafGaps, 0.95),
          maxFrameMs: rafGaps.length ? rafGaps[rafGaps.length - 1] : null,
          droppedFrames,
          loafSupported,
          longAnimationFrames: loaf.length,
          longAnimationFrameMs: loaf.reduce((sum, e) => sum + e.duration, 0),
          longestAnimationFrameMs: loaf.reduce(
            (max, e) => Math.max(max, e.duration),
            0,
          ),
          longAnimationFrameScriptMs: loaf.reduce(
            (sum, e) => sum + e.scriptMs,
            0,
          ),
          longAnimationFrameStyleLayoutMs: loaf.reduce(
            (sum, e) => sum + e.styleLayoutMs,
            0,
          ),
        }
      },
      {
        hostSelector: GRID_HOST_SELECTOR,
        rowSelector: GRID_ROW_SELECTOR,
        windowMs: 4000,
      },
    )

    const after = metricMap(await cdp.send('Performance.getMetrics'))
    const deltaMs = (name) =>
      before[name] !== undefined && after[name] !== undefined
        ? (after[name] - before[name]) * 1000
        : null

    const metrics = {
      windowMs: Math.round(sample.elapsedMs),
      rows: sample.rows,
      spans: sample.spans,
      mutationBatches: sample.mutationBatches,
      frames: sample.frames,
      medianFrameMs: round(sample.medianFrameMs),
      p95FrameMs: round(sample.p95FrameMs),
      maxFrameMs: round(sample.maxFrameMs),
      droppedFrames: sample.droppedFrames,
      longAnimationFrames: sample.longAnimationFrames,
      longAnimationFrameMs: Math.round(sample.longAnimationFrameMs),
      longestAnimationFrameMs: Math.round(sample.longestAnimationFrameMs),
      longAnimationFrameScriptMs: Math.round(sample.longAnimationFrameScriptMs),
      longAnimationFrameStyleLayoutMs: Math.round(
        sample.longAnimationFrameStyleLayoutMs,
      ),
      taskMs: Math.round(deltaMs('TaskDuration') ?? 0),
      scriptMs: Math.round(deltaMs('ScriptDuration') ?? 0),
      layoutMs: Math.round(deltaMs('LayoutDuration') ?? 0),
      recalcStyleMs: Math.round(deltaMs('RecalcStyleDuration') ?? 0),
      loafSupported: sample.loafSupported,
    }
    console.log(`throttle ${throttle}x`, JSON.stringify(metrics))
  } finally {
    await p.close()
  }
})
