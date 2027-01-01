import { openGame } from './open.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({
  channel: 'chrome',
  args: [
    '--enable-unsafe-swiftshader',
    '--mute-audio',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
const click = (p, id) =>
  p
    .locator('[data-act=' + id + ']')
    .first()
    .click({ timeout: 10000 })
async function page(custom = false) {
  const p = await b.newPage({ viewport: { width: 900, height: 550 } })
  p.on('pageerror', (e) => console.log('ERROR', e.message))
  await openGame(p, false)
  await p.locator('[data-act=skipWelcome]').click({ timeout: 25000 })
  if (custom) {
    await click(p, 'characters')
    await click(p, 'creator')
    await p.selectOption('[data-part="11"]', '4')
    await click(p, 'saveHero')
  }
  await click(p, 'rooms')
  return p
}
try {
  const [a, c] = await Promise.all([page(true), page()])
  await click(a, 'create')
  await a.waitForFunction(() => window.check().room?.code)
  const code = await a.evaluate(() => window.check().room.code)
  await c.locator('#code').fill(code)
  await click(c, 'join')
  await click(a, 'recover')
  await c.waitForFunction(() => window.check().room?.recover === false)
  await click(c, 'ready')
  await click(a, 'start')
  await Promise.all([a, c].map((p) => p.waitForFunction(() => window.check().screen === 'play')))
  for (const tab of [a, c]) {
    assert(await tab.locator('#hud').isVisible())
    assert(await tab.locator('#pause').isVisible())
    assert(await tab.locator('#weapon').isVisible())
  }
  assert.equal(await c.evaluate(() => check().s.players[0].style[11]), 4)
  console.log('Custom jetpack replicated to guest')
  await a.keyboard.down('ArrowRight')
  await a.keyboard.down('z')
  await a.waitForSelector('#hud[data-aim=focus]')
  await c.waitForFunction(() => window.check().s.players[0].focus > 0.9)
  await a.mouse.down()
  await a.keyboard.down('Space')
  await a.keyboard.down('w')
  await c.waitForFunction(() => window.check().s.players[0].fuel < 93)
  await c.waitForFunction(() => {
    let p = window.check().s.players[0]
    return p.flying && p.slots[0].n < 30 && p.action === 'Shoot'
  })
  await a.keyboard.up('ArrowRight')
  await a.mouse.up()
  await a.keyboard.up('z')
  await c.waitForFunction(() => !window.check().s.players[0].aim)
  console.log('Desktop Z aim and release replicated to guest')
  await a.keyboard.up('Space')
  await a.keyboard.up('w')
  await c.keyboard.press('q')
  const openTick = await c.evaluate(() => window.check().s.tick)
  await c.waitForFunction((n) => window.check().s.tick > n + 5, openTick)
  await click(c, 'say-thanks')
  await a.waitForFunction(() => document.querySelector('#subtitle').textContent.includes('താങ്ക്സ്'))
  console.log(
    'Two live browsers',
    code,
    await a.evaluate(() => window.check().s.players.map((p) => [p.skin, p.hp, p.fuel])),
    await a.locator('#subtitle').innerText(),
  )
  assert.equal(await a.evaluate(() => window.check().screen), 'play')
  // A has locked the pointer to aim. Escape must open its menu and unlock it.
  await a.keyboard.press('Escape')
  await a.waitForFunction(() => window.check().screen === 'pause' && !document.pointerLockElement)
  const tick = await c.evaluate(() => window.check().s.tick)
  await c.waitForFunction((t) => window.check().s.tick > t + 5, tick)
  console.log('Pointer released, online clock continued')
  await click(a, 'exit')
  await c.waitForFunction(() => window.check().s.players.length === 1)
  await click(c, 'pause')
  await click(c, 'exit')
  console.log('Both clients exited normally')
} finally {
  await b.close()
}
