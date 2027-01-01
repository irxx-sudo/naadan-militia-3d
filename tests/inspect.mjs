import { openGame } from './open.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
})
const p = await browser.newPage({ viewport: { width: 1440, height: 810 } })
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.log('ERROR', e.message)
})
p.on('console', (m) => {
  if (m.type() === 'error') console.log(m.text().slice(0, 160))
})
const click = (a) =>
  p
    .locator('[data-act="' + a + '"]')
    .first()
    .click({ timeout: 6500 })
const shot = async (k) => {
  await p.waitForTimeout(380)
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + k + '.png' })
}
try {
  await openGame(p)
  await p.locator('[data-act=skipWelcome]').click({ timeout: 25000 })
  await p.waitForSelector('.brand', { timeout: 25000 })
  if (await p.locator('[data-act=gfxNoticeOk]').isVisible()) {
    assert.match(await p.locator('.gfx-onboard').textContent(), /Enjoy enhanced graphics!/)
    await click('gfxNoticeOk')
    assert.equal(await p.locator('.gfx-onboard').count(),0)
  }
  await shot('menu')
  await p.setViewportSize({ width: 844, height: 390 })
  await shot('small')
  assert(
    await p.evaluate(() =>
      Array.from(document.querySelectorAll('.cards button')).every(
        (b) => b.getBoundingClientRect().right <= innerWidth,
      ),
    ),
  )
  await click('fullscreen')
  await p.waitForFunction(() => !!document.fullscreenElement)
  await click('fullscreen')
  await p.waitForFunction(() => !document.fullscreenElement)
  await click("dismissGuide")
  await p.setViewportSize({ width: 1440, height: 810 })
  for (const a of ['map', 'profile', 'settings', 'joinDialog', 'rooms']) {
    await click(a)
    await click('back')
  }
  await click('characters')
  await p.mouse.move(920, 190)
  await p.mouse.down()
  await p.mouse.move(715, 190, { steps: 10 })
  await p.mouse.up()
  await click('home')
  await click('pick1')
  await click('playMode')
  assert(
    await p
      .locator('[data-act=create]')
      .innerText()
      .then((t) => /team/i.test(t)),
  )
  await click('back')
  await click('pick2')
  await click('playMode')
  await click('back')
  await click('pick0')
  await click('arsenal')
  for (let i = 0; i < 8; i++) {
    await click('gear' + i)
    if (i === 4) await shot('arsenal')
  }
  await click('home')
  for (let i = 0; i < 4; i++) {
    await click('characters')
    await click('skin' + i)
    await shot('skin' + i)
    await click('home')
    await click('offline')
    await click('launch')
    await p.waitForFunction(() => window.check().p?.ground)
    await p.waitForTimeout(250)
    const standing = await p.evaluate(() => check().pose.feet)
    await p.keyboard.down('c')
    await p.waitForFunction(() => check().p.duck > 0.99)
    const bent = await p.evaluate(() => check().pose.feet)
    assert(bent.every((h, j) => Math.abs(h - standing[j]) < 0.04))
    if (!i) await shot('crouch')
    await p.keyboard.up('c')
    await p.keyboard.press('v')
    await p.waitForFunction(() => check().p.shoulder < -0.95)
    await p.keyboard.press('v')
    await p.keyboard.down('w')
    await p.waitForTimeout(340)
    await p.keyboard.press('b')
    await p.waitForTimeout(160)
    await p.keyboard.down('Space')
    await p.mouse.down()
    await p.waitForTimeout(560)
    const { p: a, pose } = await p.evaluate(() => window.check())
    assert(
      pose.anim === 'Jetpack_Fly' && pose.attached && pose.jets === 2 && pose.upper.includes('upperShoot'),
      JSON.stringify(pose),
    )
    assert(pose.muzzle.every(Number.isFinite))
    console.log(pose.anim, pose.jets, pose.upper, pose.attached)
    console.log(i, a.p, a.fuel, a.slots[0].n)
    assert(a.skin === i && a.flying && a.slots[0].n < 30)
    await shot('jet' + i)
    await p.keyboard.up('Space')
    await p.mouse.up()
    await p.keyboard.up('w')
    await p.waitForFunction(() => window.check().p.ground, null, { timeout: 7500 })
    await p.keyboard.press('r')
    await p.waitForTimeout(150)
    await p.keyboard.press('2')
    await p.waitForFunction(() => window.check().p.slot === 1)
    await p.keyboard.press('q')
    if (!i) await shot('wheel')
    await click('moreChat')
    await click('back')
    await p.keyboard.down('Tab')
    await click('resume')
    await p.keyboard.up('Tab')
    await click('pause')
    await click('exit')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
