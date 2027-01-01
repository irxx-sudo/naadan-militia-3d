import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
const url = process.env.URL || 'http://127.0.0.1:2567'
const p = await browser.newPage({ viewport: { width: 1180, height: 680 } })
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.message)
})
const shot = async (n) => {
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + n + '.png' })
}
const act = (a) =>
  p
    .locator('[data-act="' + a + '"]')
    .first()
    .click()
try {
  await p.goto(url, { waitUntil: 'domcontentloaded' })
  await p.click('[data-skin="2"]')
  console.log('Gate interaction ms', await p.evaluate(() => Math.round(performance.now())))
  await p.waitForLoadState()
  const resources = await p.evaluate(() =>
    performance.getEntriesByType('resource').map((r) => [r.name, r.transferSize]),
  )
  console.log(
    'Initial resources',
    resources.length,
    resources.reduce((n, r) => n + r[1], 0),
  )
  assert(!resources.some(([u]) => /\.glb|physics-|graphics-|main-/.test(u)))
  await shot('entry')
  const start = Date.now()
  await p.click('[data-go="home"]')
  await act('skipWelcome')
  await p.waitForSelector('.home')
  console.log('Guest to full home ms', Date.now() - start)
  await act('settings')
  await p.selectOption('[data-set="quality"]', '2')
  await p.locator('button.primary[data-act=back]').click()
  await p.evaluate(async () => {
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, {once:true}))
  })
  const cache = await p.evaluate(async () => {
    const k = (await caches.keys()).find((k) => k.startsWith('junction-161-'))
    return k && (await (await caches.open(k)).keys()).length
  })
  console.log('Offline cache entries', cache)
  assert(cache > 40)
  const shell = await p.evaluate(async () => {
    const response = await caches.match('/')
    return [response?.status, response?.redirected, response?.headers.get('content-type')?.split(';')[0]]
  })
  assert.deepEqual(shell, [200, false, 'text/html'])
  await p.context().setOffline(true)
  await p.reload()
  await p.click('[data-go=offline]')
  await act('launch')
  await p.waitForSelector('#hud:visible')
  await p.waitForTimeout(800)
  await shot('cached')
  console.log('Offline reload and battle passed')
  await p.goto(url + '/#qa')
  await p.reload()
  await act('offline')
  await act('launch')
  await p.waitForFunction(() => check().p?.ground)
  const ammo = () => p.evaluate(() => check().p.slots[0].n)
  for (const key of ['f', 'j']) {
    const n = await ammo()
    await p.keyboard.press(key)
    await p.waitForFunction((n) => check().p.slots[0].n < n, n)
    assert.equal(await ammo(), n - 1)
    await p.waitForTimeout(180)
  }
  await p.keyboard.down('k')
  await p.waitForSelector('#hud[data-aim=focus]')
  await p.keyboard.up('k')
  await p.keyboard.press('l')
  await p.waitForFunction(() => check().p.reload > 0)
  await p.keyboard.down('w')
  await p.keyboard.down('Shift')
  await p.waitForTimeout(1200)
  await p.keyboard.up('w')
  await p.keyboard.up('Shift')
  await p.keyboard.press('9')
  await p.waitForFunction(() => check().p.slot === 1)
  await p.keyboard.press('i')
  await p.waitForFunction(() => check().p.slot === 0)
  console.log('F, J single rounds, K aim, L reload, sprint, 9 and I passed')
  const client = await p.context().newCDPSession(p)
  await client.send('Performance.enable')
  const metrics = async () =>
    Object.fromEntries(
      (await client.send('Performance.getMetrics')).metrics
        .filter((m) => ['TaskDuration', 'JSHeapUsedSize', 'Nodes'].includes(m.name))
        .map((m) => [m.name, m.value]),
    )
  await client.send('HeapProfiler.collectGarbage')
  console.log('Before', await metrics(), await p.evaluate(() => check().workload))
  const samples = []
  for (let i = 0; i < Number(process.env.SAMPLES || 15); i++) {
    await p.keyboard.down(i % 2 ? 'a' : 'd')
    await p.waitForTimeout(2000)
    await p.keyboard.up(i % 2 ? 'a' : 'd')
    samples.push(
      await p.evaluate(() => ({
        fps: check().fps,
        tick: check().s.tick,
        width: document.querySelector('#view').width,
      })),
    )
  }
  console.log(samples)
  await client.send('HeapProfiler.collectGarbage')
  console.log('After', await metrics(), await p.evaluate(() => check().workload))
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
