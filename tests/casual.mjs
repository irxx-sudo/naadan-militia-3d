import { openGame } from './open.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
})
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.setDefaultTimeout(9000)
const shot = async (name) => {
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + name + '.png' })
}
const aim = async (mode, fov) => {
  await p.waitForFunction(
    ([mode, fov]) =>
      document.querySelector('#hud').dataset.aim === mode && Math.abs(window.check().pose.fov - fov) < 0.3,
    [mode, fov],
  )
  console.log(mode, 'FOV', Math.round(await p.evaluate(() => window.check().pose.fov)))
}
try {
  await openGame(p)
  await p.locator('[data-act=skipWelcome]').click({ timeout: 25000 })
  await p.locator('[data-act=offline]').first().click()
  assert.equal(await p.locator('[data-set=difficulty]').inputValue(), '0')
  await p.locator('[data-act=launch]').click()
  await p.waitForFunction(() => window.check().p?.ground && window.check().audio.sources === 39)
  assert.equal(await p.evaluate(() => check().audio.variants), 32)
  // Arrange test equipment and health in the existing offline-only QA scene.
  await p.evaluate(() => {
    const { s, p } = window.check()
    s.players = [p]
    p.hp = 19
  })
  await p.waitForSelector('#vitals.low')
  assert(!(await p.locator('#touch').isVisible()))
  await aim('normal', 61)
  await shot('normal')
  await p.mouse.move(640, 360)
  await p.keyboard.down('z')
  await aim('focus', 45)
  await p.mouse.down({ button: 'right' })
  await p.keyboard.up('z')
  await p.waitForTimeout(260)
  await aim('focus', 45)
  await shot('focus')
  await p.keyboard.down('z')
  await p.mouse.up({ button: 'right' })
  await p.waitForTimeout(260)
  await aim('focus', 45)
  await p.keyboard.up('z')
  await aim('normal', 61)
  await p.evaluate(() => {
    const p = window.check().p
    p.slots[0] = { id: 4, n: 5, reserve: 15 }
    p.hp = 100
  })
  await p.keyboard.down('z')
  await aim('scope', 25)
  assert.equal(await p.locator('#scope').evaluate((el) => getComputedStyle(el).opacity), '1')
  await shot('scope')
  await p.mouse.down()
  await p.waitForFunction(() => window.check().p.slots[0].n === 4)
  await p.mouse.up()
  await p.evaluate(() => {
    window.check().p.shield = 50
  })
  await aim('normal', 61)
  assert(await p.evaluate(() => window.check().p.blocking))
  await p.keyboard.up('z')
  console.log('Desktop Z, right mouse, both release orders and Z sniper fire passed')
  await p.evaluate(() => {
    const p = window.check().p
    p.shield = 0
    p.cool = 0
  })
  await p.keyboard.down('x')
  await p.waitForFunction(() => window.check().p.action === 'melee')
  await p.keyboard.up('x')
  assert.equal(await p.locator('#hud').getAttribute('data-aim'), 'normal')
  await p.waitForFunction(() => !!document.pointerLockElement)
  const yaw = await p.evaluate(() => window.check().yaw)
  await p.keyboard.down('q')
  await p.waitForTimeout(280)
  assert.equal(
    await p.locator('#chatShade').evaluate((el) => getComputedStyle(el).backdropFilter),
    'blur(7px)',
  )
  await p.mouse.move(640, 245, { steps: 4 })
  await p.waitForSelector('#ui .chosen[data-act=say-need_help]')
  await shot('highlight')
  await p.keyboard.up('q')
  await p.waitForFunction(() => window.check().audio.voice && window.check().screen === 'play')
  assert(await p.evaluate(() => !!document.pointerLockElement))
  assert.equal(await p.evaluate(() => window.check().yaw), yaw)
  assert.equal(await p.evaluate(() => window.check().p.slots[0].n), 4)
  console.log('Voice channel active', await p.locator('#subtitle').textContent())
  await p.keyboard.down('q')
  await p.keyboard.press('Escape')
  await p.keyboard.up('q')
  await p.waitForFunction(() => window.check().screen === 'play')
  assert.deepEqual(errors, [])
  console.log('Scoped shot, shield, melee, HUD, pointer lock, hold Q, audio, blur and Escape passed')
} finally {
  await browser.close()
}
