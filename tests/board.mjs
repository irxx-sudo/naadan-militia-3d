// Exercise the live HUD when the standings change during a respawn.
// Only this offline test arranges values. Online clients cannot submit scores.
import { chromium } from 'playwright-core'
import { openGame } from './open.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
})
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } })
  p.setDefaultTimeout(9000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await openGame(p, true)
  const click = (key) =>
    p
      .locator('[data-act="' + key + '"]')
      .first()
      .click()
  await click('skipWelcome')
  await click('settings')
  await click('stab-controls')
  await p.selectOption('[data-set=desktop]', '1')
  await click('back')
  await click('offline')
  await click('launch')
  await p.waitForFunction(() => check().p?.ground)
  await p.mouse.click(512, 250)
  await p.waitForFunction(() => document.pointerLockElement !== null)
  await p.keyboard.press('f')
  await p.waitForFunction(() => check().p.slots[0].n < 30)
  await p.keyboard.down('z')
  await p.waitForSelector('#hud[data-aim=focus]')
  await p.keyboard.up('z')
  console.log('Trackpad preset captured pointer, fired with F and focused with Z')
  await p.evaluate(() => {
    const { s } = check()
    s.players[1].kills = 2
  })
  await p.waitForFunction(() => document.querySelector('#feed').innerText.includes('NEW LEADER'))
  await p.evaluate(() => {
    check().p.kills = 3
  })
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('junction.v1')).best === 3)
  await p.evaluate(() => {
    Object.assign(check().p, { dead: 5, hp: 0, deaths: 1, killer: 'BOT Appu', fatalWeapon: 4 })
  })
  await p.waitForSelector('#defeat .leader.local')
  await p.evaluate(() => {
    check().s.players[1].kills = 4
  })
  await p.waitForFunction(() =>
    document.querySelector('#defeat strong')?.textContent?.includes('2 more to pass'),
  )
  assert.match(await p.locator('#defeat h3').innerText(), /Paddy-Field/i)
  await p.waitForFunction(() => !check().p.dead)
  await p.waitForSelector('#defeat .ranking', { state: 'detached' })
  await p.keyboard.down('w')
  await p.waitForFunction(() => Math.hypot(...check().p.v) > 1)
  await p.keyboard.up('w')
  assert.deepEqual(errors, [])
  console.log(
    'Arranged standings changed leader and updated best, rank gap and countdown. Respawn restored movement.',
  )
} finally {
  await browser.close()
}
