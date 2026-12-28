import { chromium } from 'playwright-core'
import { openGame } from './open.mjs'
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--mute-audio'] })
try {
  const p = await b.newPage({
    viewport: { width: 844, height: 390 },
    hasTouch: true,
    isMobile: true,
    serviceWorkers: 'block',
  })
  p.on('pageerror', console.error)
  await p.addInitScript(() =>
    localStorage.setItem(
      'junction.v1',
      JSON.stringify({
        onboarded: true,
        bots: 5,
        quality: 'Medium',
        frameMode: Number(location.search.includes('lowfps')),
      }),
    ),
  )
  await openGame(p, true)
  if (process.env.LOWFPS) await p.goto('http://game.test/?lowfps#qa')
  for (const a of ['offline', 'launch'])
    await p
      .locator('[data-act=' + a + ']')
      .first()
      .click()
  await p.waitForTimeout(1200)
  await p.keyboard.down('w')
  await p.mouse.down()
  console.log(
    await p.evaluate(async () => {
      const a = [],
        start = performance.now(),
        tick = check().s.tick
      let prev = start
      while (prev - start < 6000) {
        await new Promise((r) => requestAnimationFrame(r))
        const t = performance.now()
        a.push(t - prev)
        prev = t
      }
      a.sort((x, y) => x - y)
      return {
        renderFPS: check().fps,
        audio: check().audio,
        fps: (a.length * 1000) / (prev - start),
        p95ms: a[Math.floor(0.95 * a.length)],
        ticks: check().s.tick - tick,
        ammo: check().p.slots[0].n,
        players: check().s.players.length,
      }
    }),
  )
} finally {
  await b.close()
}
