import { chromium } from 'playwright-core'
import { openGame } from './open.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
})
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 630 }, serviceWorkers: 'block' })
  p.setDefaultTimeout(8500)
  const errors = []
  p.on('pageerror', (err) => {
    console.error(err.message)
    errors.push(err.message)
  })
  const click = (a) =>
    p
      .locator('[data-act=' + a + ']:visible')
      .first()
      .click()
  await openGame(p, true)
  await click('skipWelcome')
  await click('characters')
  await click('creator')
  await click('randomHero')
  await p.waitForTimeout(300)
  await click('resetHero')
  await p.fill('#heroName', 'Kaveri')
  const style = [2, 1, 1, 2, 0, 1, 2, 2, 1, 1, 1, 1, 3]
  for (const [i, value] of style.entries()) await p.selectOption('[data-part="' + i + '"]', String(value))
  async function shot(file) {
    await p.waitForTimeout(400)
    if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + file + '.png' })
  }
  await shot('creator')
  await p.selectOption('#previewAnim', 'Run')
  await p.setViewportSize({ width: 844, height: 390 })
  await shot('creator-small')
  await click('saveHero')
  await p.reload()
  await click('offline')
  await click('launch')
  await p.waitForFunction(() => check().p?.style.length)
  assert.deepEqual(await p.evaluate(() => check().p.style), style)
  assert.equal(await p.evaluate(() => check().p.name), 'Kaveri')
  await shot('custom-game')
  assert.deepEqual(errors, [])
  console.log('Creator preview, randomize, reset, mixed wardrobe, save, reload and battle passed')
} finally {
  await browser.close()
}
