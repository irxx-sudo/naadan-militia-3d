// Frame limit and device detection defaults, using the built files.
import { chromium } from 'playwright-core'
import { openGame } from './open.mjs'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  for (const [name, options, expected] of [
    ['phone', { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true }, 1],
    ['desktop', { viewport: { width: 900, height: 500 } }, 0],
  ]) {
    const context = await b.newContext({ ...options, serviceWorkers: 'block' })
    const p = await context.newPage()
    await openGame(p, true)
    await p.waitForFunction(() => window.check?.().screen === 'welcome', null, { timeout: 60000 })
    await p.locator('[data-act=skipWelcome]').click()
    await p.locator('[data-act=settings]:visible').first().click()
    assert.equal(Number(await p.locator('[data-set=frameMode]').inputValue()), expected, name)
    console.log(name, 'default frame limit', expected ? 30 : 60)
    await context.close()
  }
} finally {
  await b.close()
}
