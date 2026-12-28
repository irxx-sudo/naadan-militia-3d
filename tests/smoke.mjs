import { openGame } from './open.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--mute-audio'] })
const p = await b.newPage({ viewport: { width: 1280, height: 760 } })
p.on('pageerror', (e) => console.log('ERROR', e.message))
p.on('console', (m) => {
  if (m.type() === 'error') console.log('err', m.text().slice(0, 200))
})
const click = (a) =>
  p
    .locator('[data-act="' + a + '"]')
    .first()
    .click({ timeout: 10000 })
const stats = () =>
  p.evaluate(() => {
    let q = window.check()
    return [q.screen, q.fps, q.audio, q.p?.p, q.p?.fuel, q.s?.tick, q.p?.slots[0].n]
  })
const shot = async (name) => {
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + name + '.png' })
}
try {
  await openGame(p)
  await p.locator('[data-act=skipWelcome]').click({ timeout: 25000 })
  await p.waitForSelector('.home', { timeout: 35000 })
  await p.waitForTimeout(650)
  await shot('home')
  await click('characters')
  await click('skin3')
  await click('home')
  await click('offline')
  await p.waitForFunction(() => window.check().audio.sources === 39 && window.check().audio.started)
  console.log(await stats())
  await click('launch')
  await p.waitForTimeout(900)
  await shot('play')
  let start = await stats()
  console.log(start)
  await p.keyboard.down('w')
  await p.keyboard.down('Space')
  await p.mouse.down()
  await p.waitForTimeout(1350)
  await p.mouse.up()
  await p.keyboard.up('w')
  await p.keyboard.up('Space')
  let during = await stats()
  console.log(during)
  assert(during[4] < 100 && during[6] < 30 && during[2].started && during[2].mode === 'match')
  await p.keyboard.press('q')
  await click('say-follow_me')
  console.log(await p.locator('#subtitle').textContent())
  await p.evaluate(() => window.finish())
  await p.waitForSelector('[data-act="exit"]')
  console.log(await stats())
  await click('launch')
  await click('pause')
  await click('exit')
  if (process.env.PWA) {
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true))
    await p.waitForFunction(() => !!navigator.serviceWorker.controller)
    await p.context().setOffline(true)
    await p.reload()
    await p.waitForSelector('.home')
    await click('offline')
    await click('launch')
    await p.waitForTimeout(800)
    await p.waitForFunction(() => window.check().audio.started && window.check().audio.sources === 39)
    console.log('offline', await stats())
    assert((await stats())[5] > 0)
  }
} finally {
  await b.close()
}
