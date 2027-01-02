// Run after npm run build. No external requests or test accounts.
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'

const browser = await chromium.launch({channel:'chrome',args:['--mute-audio','--enable-unsafe-swiftshader']})
try {
  for (const recover of [true, false]) {
    let attempts = 0
    const page = await browser.newPage({ serviceWorkers: 'block' })
    await page.route('**/models/map.glb', async route => {
      attempts++
      if (attempts === 2 && recover) return route.fulfill({path:'dist/models/map.glb'})
      return route.fulfill({status:503})
    })
    // Use a local origin and load all other assets from the built game.
    await page.route('http://game.test/**', route => {
      const path = new URL(route.request().url()).pathname
      if (path === '/models/map.glb') return route.fallback()
      return route.fulfill({path:'dist' + (path === '/' ? '/index.html' : path)})
    })
    await page.goto('http://game.test/#qa')
    await page.waitForSelector(recover ? '[data-act=skipWelcome]' : '#retry')
    if (!recover) {
      await page.waitForTimeout(900)
      assert(await page.locator('#retry').isVisible())
    }
    assert.equal(attempts, 2)
    await page.close()
  }
  console.log('Transient map failure recovered. Repeated failure stopped at two requests.')
} finally {
  await browser.close()
}
