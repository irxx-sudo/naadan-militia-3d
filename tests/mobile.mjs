import { openGame } from './open.mjs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  const p = await b.newPage({
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 1,
    viewport: { width: 390, height: 844 },
  })
  p.on('pageerror', (e) => console.log('error', e.message))
  await openGame(p, process.env.LOCAL_DIST, true)
  assert(await p.locator('#portrait').isVisible())
  await p.setViewportSize({ width: 844, height: 390 })
  await p.locator('[data-act=skipWelcome]').click({ timeout: 25000 })
  await p.waitForSelector('.home')
  await p.locator('[data-act=offline]').tap()
  await p.locator('[data-act=launch]').tap()
  await p.waitForTimeout(800)
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + 'mobile.png' })
  await p.keyboard.down('z')
  await p.waitForTimeout(250)
  assert(!(await p.evaluate(() => window.check().p.aim)))
  await p.keyboard.up('z')
  await p.locator('#aim').tap()
  await p.waitForSelector('#hud[data-aim=focus]')
  const c = await p.context().newCDPSession(p)
  let points = []
  for (const [i, selector] of ['#joystick', '#jet', '#shoot'].entries()) {
    let box = await p.locator(selector).boundingBox()
    points.push({ x: box.x + box.width / 2, y: box.y + box.height * (i === 0 ? 0.15 : 0.5), id: i })
    await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points })
  }
  const before = await p.evaluate(() => window.check().yaw)
  points.push({ x: 500, y: 150, id: 3 })
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points })
  points[3].x += 58
  await c.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points })
  await p.waitForTimeout(900)
  assert(Math.abs((await p.evaluate(() => window.check().yaw)) - before) > 0.1)
  const r = await p.evaluate(() => {
    const { p } = window.check()
    return [p.p, p.v, p.fuel, p.slots[0].n, window.scrollY]
  })
  console.log(r)
  assert(r[2] < 100 && r[3] < 30 && r[4] === 0 && Math.hypot(r[1][0], r[1][2]) > 2)
  await c.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] })
  await p.waitForFunction(
    () => !window.check().p.flying && Math.hypot(window.check().p.v[0], window.check().p.v[2]) < 0.1,
  )
  assert(await p.evaluate(() => window.check().p.aim))
  await p.locator('#aim').tap()
  await p.waitForSelector('#hud[data-aim=normal]')
  await p.locator('#chat').tap()
  await p.waitForTimeout(300)
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + 'chat.png' })
  await p.locator('[data-act=say-enemy_ahead]').tap()
  assert((await p.locator('#subtitle').textContent()).includes('മുന്നിൽ'))
  await p.locator('#chat').tap()
  await p.touchscreen.tap(51, 93)
  await p.waitForFunction(() => window.check().screen === 'play')
  await p.locator('#swap').tap()
  await p.waitForFunction(() => window.check().p.slot === 1)
  await p.locator('[data-key=Digit1]').tap()
  await p.waitForFunction(() => window.check().p.slot === 0)
  const pad = await p.locator('#chat').boundingBox()
  await c.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ id: 9, x: pad.x + 15, y: pad.y + 15 }],
  })
  await p.waitForTimeout(280)
  const target = await p.locator('#ui .wheel').boundingBox()
  await c.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ id: 9, x: target.x + target.width * 0.5, y: target.y + target.height * 0.16 }],
  })
  await p.waitForSelector('#ui .chosen[data-act=say-need_help]')
  await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await p.waitForFunction(() => window.check().screen === 'play')
  for (const [width, height] of [
    [844, 390],
    [568, 320],
    [1024, 768],
    [932, 430],
  ]) {
    await p.setViewportSize({ width, height })
    for (const size of [0.8, 1, 1.24]) {
      const issues = await p.evaluate((size) => {
        document.body.style.setProperty('--size', String(size))
        document.body.style.setProperty('--inset', '4vw')
        window.dispatchEvent(new Event('resize'))
        const controls = [
          ...document.querySelectorAll('#touch button:not([hidden]),#joystick,#pause,#radar,#weapon'),
        ]
        const result = []
        for (const [i, el] of controls.entries()) {
          const a = el.getBoundingClientRect()
          if (a.left < 0 || a.top < 0 || a.right > innerWidth || a.bottom > innerHeight) result.push(el.id)
          for (const other of controls.slice(i + 1)) {
            const b = other.getBoundingClientRect()
            if (
              Math.min(a.right, b.right) > Math.max(a.left, b.left) &&
              Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top)
            )
              result.push(el.id + '+' + other.id)
          }
        }
        return result
      }, size)
      assert.deepEqual(issues, [], width + ' at ' + size + ' overlaps ' + issues)
    }
  }
  console.log('Portrait, landscape, multitouch and chat passed')
} finally {
  await b.close()
}
