// Two separate browser processes against a running server: URL=http://127.0.0.1:2567
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const url = process.env.URL || 'http://127.0.0.1:2567'
const launch = () => chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--mute-audio'] })
const browsers = [await launch(), await launch()]
async function open(b) {
  const p = await b.newPage({ viewport: { width: 700, height: 400 }, serviceWorkers: 'block' })
  p.on('pageerror', (e) => assert.fail(e.message))
  await p.addInitScript(() =>
    localStorage.setItem('junction.v1', JSON.stringify({ quality: 'Low', frameMode: 1, onboarded: true })),
  )
  await p.goto(url + '/#qa')
  await p.waitForFunction(() => window.check?.().screen === 'home', null, { timeout: 60000 })
  await p.waitForSelector('.home', { timeout: 60000 })
  return p
}
const click = (p, a) => p.locator('[data-act=' + a + ']:visible').first().click()
try {
  const host = await open(browsers[0]),
    guest = await open(browsers[1])
  let probes = 0, creates = 0
  if (process.env.TEST_WAKE) {
    await host.route('**/health', route => {
      if (++probes === 1) return route.fulfill({ status: 502, contentType: 'text/html', body: '<title>502</title>' })
      return route.continue()
    })
    host.on('request', r => {
      if (r.method() === 'POST' && r.url().includes('/matchmake/create/private')) creates++
    })
  }
  await click(host, 'rooms')
  await click(host, 'create')
  await host.waitForFunction(() => check().room?.code)
  if (process.env.TEST_WAKE) {
    assert.equal(probes, 2)
    assert.equal(creates, 1)
    console.log('Recovered after simulated HTTP 502 with one room creation')
  }
  const code = await host.evaluate(() => check().room.code)
  await click(guest, 'rooms')
  await guest.locator('#code').fill(code)
  await click(guest, 'join')
  await click(guest, 'ready')
  await click(host, 'start')
  for (const p of [host, guest]) await p.waitForFunction(() => check().screen === 'play' && check().s)
  const before = await guest.evaluate(() => check().s.players[0])
  await host.keyboard.down('w')
  await host.keyboard.down('Space')
  await guest.waitForFunction(() => check().s.players[0].fuel < 90)
  await host.keyboard.up('Space')
  await host.keyboard.up('w')
  const after = await guest.evaluate(() => check().s.players[0])
  assert(Math.hypot(after.p[0] - before.p[0], after.p[2] - before.p[2]) > 0.5)
  console.log('Room ' + code + ': guest saw the host move and use jetpack fuel', before.fuel, '->', after.fuel)
} finally {
  for (const b of browsers) await b.close()
}
