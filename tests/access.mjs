import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { openGame } from './open.mjs'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
})
const errors = []
let p
const wait = (fn) => p.waitForFunction(fn, undefined, { timeout: 12000 })
const stage = (n) => p.waitForFunction((n) => window.check().stage === n, n, { timeout: 10000 })
const button = (name) => p.locator('[data-act="' + name + '"]').first()
const key = (k) => p.keyboard.press(k)
const shot = async (name) => {
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + name + '.png' })
}
async function open(mobile = false) {
  p = await browser.newPage({
    serviceWorkers: 'block',
    viewport: mobile ? { width: 844, height: 390 } : { width: 1100, height: 640 },
    isMobile: mobile,
    hasTouch: mobile,
  })
  p.setDefaultTimeout(12000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  if (!mobile)
    await p.addInitScript(
      () =>
        localStorage.getItem('junction.v1') ||
        localStorage.setItem('junction.v1', JSON.stringify({ desktop: 2 })),
    )
  await openGame(p, true)
  await button('tutorial').waitFor()
}
async function desktop() {
  await open()
  assert.equal(await p.evaluate(() => document.activeElement?.getAttribute('data-act')), 'tutorial')
  await key('Enter')
  await stage(0)
  await key('ArrowRight')
  await p.waitForTimeout(100)
  await key('ArrowRight')
  await wait(() => Math.abs(check().p.yaw) > 0.035)
  await p.keyboard.down('w')
  await stage(1)
  await p.keyboard.up('w')
  console.log('Keyboard welcome, turn and checkpoint passed')
  await shot('roof')
  await p.keyboard.down('Space')
  await wait(() => check().p.p[1] > 3.6)
  await p.keyboard.down('w')
  await wait(() => check().p.p[1] > 7)
  await p.keyboard.up('Space')
  await wait(() => check().p.p[2] < -14.5)
  await p.keyboard.up('w')
  await stage(2)
  console.log('Space hold, flight and rooftop landing passed')
  await p.keyboard.down('f')
  await wait(() => document.querySelectorAll('.damageNumber').length >= 2)
  await shot('damage')
  assert(await p.locator('#labels .enemy').first().isVisible())
  await stage(3)
  await p.keyboard.up('f')
  console.log('Target, damage numbers and health bar passed')
  await key('2')
  await wait(() => check().p.slot === 1)
  await key('r')
  await wait(() => check().p.slots[1].n === 5)
  await key('ShiftRight')
  await wait(() => document.querySelector('#hud').dataset.aim === 'scope')
  await key('ShiftRight')
  await p.keyboard.down('w')
  await wait(() => document.querySelector('.healing'))
  await stage(4)
  await p.keyboard.up('w')
  console.log('Reload, sniper scope, healing and three pickups passed')
  await key('q')
  await key('ArrowRight')
  await key('Enter')
  await wait(() => document.querySelector('#defeat .ranking'))
  await shot('ranks')
  assert.match(await p.locator('#defeat').innerText(), /Coach/)
  await wait(() => check().p.dead > 0 && check().p.dead < 2)
  assert.match(await p.locator('#defeat').innerText(), /Respawning in\s+[12]/i)
  await button('practice').waitFor()
  assert.equal(await p.locator('#defeat').innerText(), '')
  console.log('Keyboard chat, live ranks, countdown, respawn passed')
  await button('practice').click()
  await wait(() => check().s.players.length === 3 && check().s.left <= 75)
  await p.keyboard.down('Tab')
  await wait(() => document.querySelector('#ui .ranking'))
  assert.match(await p.locator('#ui .ranking').innerText(), /BOT/)
  await p.keyboard.up('Tab')
  await wait(() => check().screen === 'play')
  if (process.env.FULL_PRACTICE)
    await p.waitForFunction(() => check().screen === 'graduate', undefined, { timeout: 150000 })
  else await p.evaluate(() => finish())
  await button('offline').waitFor()
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('junction.v1')).played), 0)
  await p.reload()
  await p.waitForSelector('.home')
  console.log(
    'Guided match, score key, ' +
      (process.env.FULL_PRACTICE ? 'full 75s' : 'accelerated end') +
      ' and saved onboarding passed',
  )
  await button('settings').click()
  await button('stab-controls').click()
  await p.selectOption('[data-set=desktop]', '2')
  await button('mapping').click()
  await button('bind-KeyF').click()
  await key('KeyH')
  assert.match(await button('bind-KeyF').innerText(), /Already used/i)
  await key('KeyP')
  await key('Escape')
  await key('Escape')
  await button('offline').click()
  await button('launch').click()
  await key('p')
  await wait(() => check().p.slots[0].n < 30)
  await key('Escape')
  await key('Enter')
  await wait(() => check().screen === 'play')
  console.log('Keyboard only binding, fire and pause/resume passed')
  await p.close()
}
async function touchMatch() {
  await open(true)
  await button('tutorial').tap()
  for (let n = 0; n < 5; n++) {
    await stage(n)
    await button('nextStage').tap()
  }
  await button('practice').tap()
  await stage(5)
  const c = await p.context().newCDPSession(p)
  const dispatch = (type, ...touchPoints) =>
    c.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints })
  const [left, right] = await p.evaluate(() =>
    ['joystick', 'shoot'].map((id, i) => {
      const b = document.getElementById(id).getBoundingClientRect()
      return { id: i + 1, x: b.x + b.width / 2, y: b.y + b.height / 2 }
    }),
  )
  await dispatch('Start', left)
  await dispatch('End')
  await dispatch('Start', left)
  await dispatch('Start', left, right)
  await dispatch('Move', { ...left, y: left.y - 84 }, { ...right, x: right.x + 14 })
  await wait(
    () =>
      check().p.flying &&
      check().p.slots[0].n < 30 &&
      document.querySelector('#flight').textContent.includes('Jetpack'),
  )
  await wait(() => check().p.depleted)
  await dispatch('End')
  await wait(() => document.querySelector('#flight').textContent.includes('Recharging'))
  await wait(() => check().p.ground && !check().p.depleted)
  await p.locator('#aim').tap()
  await wait(() => check().p.aim)
  await p.locator('#aim').tap()
  await p.locator('#time').tap()
  await wait(() => document.querySelector('#ui .ranking'))
  await button('resume').tap()
  console.log('Touch-only practice flight, exhaustion, recharge, aim and live scores passed')
  for (let i = 0; i < 32; i++) {
    if (await p.evaluate(() => check().screen === 'graduate')) break
    await dispatch('Start', left)
    await dispatch('Start', left, right)
    await dispatch(
      'Move',
      { ...left, x: left.x + (i % 2 ? -34 : 34), y: left.y - 30 },
      { ...right, x: right.x + 15 },
    )
    await p.waitForTimeout(1600)
    await dispatch('End')
    await p.waitForTimeout(650)
  }
  await p.waitForFunction(() => check().screen === 'graduate', undefined, { timeout: 45000 })
  console.log('Full 75s guided match completed with touch only')
}
async function touch() {
  await open(true)
  await button('tutorial').tap()
  await stage(0)
  await shot('simple')
  await button('nextStage').tap()
  await stage(1)
  const c = await p.context().newCDPSession(p)
  const point = async (id, selector, x = 0.5, y = 0.5) => {
    const b = await p.locator(selector).boundingBox()
    return { id, x: b.x + x * b.width, y: b.y + y * b.height }
  }
  const touch = (type, ...touchPoints) =>
    c.send('Input.dispatchTouchEvent', { type: 'touch' + type, touchPoints })
  const left = await point(1, '#joystick'),
    right = await point(2, '#shoot', 0.76, 0.42)
  await touch('Start', left)
  await touch('End')
  await touch('Start', left)
  await touch('Start', left, right)
  await touch('Move', { ...left, y: left.y - 86 }, { ...right, x: right.x + 22 })
  await wait(
    () =>
      check().p.flying &&
      check().p.fuel < 96 &&
      check().p.slots[0].n < 30 &&
      Math.abs(check().yaw) > 0.08 &&
      Math.hypot(check().p.v[0], check().p.v[2]) > 2,
  )
  await touch('Cancel')
  await wait(() => !check().p.flying && Math.hypot(check().p.v[0], check().p.v[2]) < 0.1)
  const ammo = await p.evaluate(() => check().p.slots[0].n)
  await p.waitForTimeout(450)
  assert.equal(await p.evaluate(() => check().p.slots[0].n), ammo)
  console.log('Two simultaneous touches move, fly, aim, fire and cancel passed')
  await button('repeatStage').tap()
  await stage(1)
  await button('quitLesson').tap()
  await button('settings').tap()
  await button('stab-controls').tap()
  await button('layout').tap()
  const start = await point(3, '#joystick')
  await touch('Start', start)
  await touch('Move', { ...start, x: start.x + 54, y: start.y - 45 })
  await touch('End')
  await button('saveLayout').tap()
  await p.locator('button.primary[data-act=back]').tap()
  await button('offline').tap()
  await button('launch').tap()
  const end = await point(3, '#joystick')
  const snap = (px, extent) => Math.round(px * 50 / extent) * extent / 50
  assert(Math.abs(end.x - snap(start.x + 54, 844)) < 3)
  assert(Math.abs(end.y - snap(start.y - 45, 390)) < 3)
  console.log('Restart, skip, exit and layout drag/save passed')
  await button('pause').tap()
  await button('exit').tap()
  await button('settings').tap()
  await button('stab-controls').tap()
  await button('layout').tap()
  await button('restore').tap()
  await button('saveLayout').tap()
  assert.equal(await p.locator('[data-set=assistedFire]').count(), 0)
  await button('tutorial').tap()
  const move = await point(4, '#joystick', 0.5, 0.03)
  await touch('Start', move)
  await p.waitForTimeout(600)
  assert(await p.evaluate(() => check().p.ground && !check().p.flying))
  await touch('End')
  await button('nextStage').tap()
  await button('nextStage').tap()
  await stage(2)
  await p.locator('#aim').tap()
  await p.waitForTimeout(450)
  assert.equal(await p.evaluate(() => check().p.slots[0].n), 30)
  await p.locator('#shoot').tap()
  await wait(() => check().p.slots[0].n < 30)
  await button('quitLesson').tap()
  console.log('Ground run, no automatic fire, tap to fire passed')
  for (const mode of [0, 1, 2]) {
    await button('settings').tap()
  await button('stab-controls').tap()
    await p.selectOption('[data-set=touchMode]', String(mode))
    await p.locator('button.primary[data-act=back]').tap()
    await button('offline').tap()
    await button('launch').tap()
    await wait(() => check().p.ground)
    await p.evaluate(() => {
      const { s, p } = check()
      s.players = [p]
    })
    for (const [width, height] of [
      [568, 320],
      [844, 390],
      [1024, 768],
      [932, 430],
    ]) {
      await p.setViewportSize({ width, height })
      for (const size of [0.8, 1, 1.24]) {
        const issues = await p.evaluate((size) => {
          document.body.style.setProperty('--size', String(size))
          document.body.style.setProperty('--inset', '4vw')
          window.dispatchEvent(new Event('resize'))
          const parts = [...document.querySelectorAll('#touch > *,#pause,#radar,#weapon')].filter(
            (el) => el.offsetWidth,
          )
          const result = []
          for (const [i, el] of parts.entries()) {
            const a = el.getBoundingClientRect()
            if (a.left < 0 || a.right > innerWidth || a.top < 0 || a.bottom > innerHeight) result.push(el.id)
            for (const other of parts.slice(i + 1)) {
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
        if (issues.length) errors.push([mode, width, height, size, issues])
      }
    }
    await button('pause').tap()
    await button('exit').tap()
  }
  console.log('Two-, three- and four-finger layout issues', JSON.stringify(errors))
  await p.close()
}
try {
  if (process.argv[2] === 'match') await touchMatch()
  else {
    if (process.argv[2] !== 'touch') await desktop()
    if (process.argv[2] !== 'desktop') await touch()
  }
  assert.deepEqual(errors, [])
} catch (e) {
  if (!p.isClosed()) {
    console.log(
      await p.evaluate(() => [
        window.check?.().screen,
        window.check?.().stage,
        window.check?.().p,
        document.body.innerText.slice(-550),
      ]),
    )
    await shot('failure')
  }
  throw e
} finally {
  await browser.close()
}
