// Build first. Use Playwright WebKit and Firefox, plus Chrome installed locally.
import { chromium, firefox, webkit } from 'playwright-core'
import { once } from 'node:events'
import express from 'express'
import assert from 'node:assert/strict'
const server = express().use(express.static('dist')).listen(0, '127.0.0.1')
await once(server, 'listening')
try {
  for (const engine of [firefox, webkit, chromium]) {
    const browser = await engine.launch(engine === chromium
      ? { channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--mute-audio'] }
      : {})
    const errors = []
    try {
      const p = await browser.newPage({ viewport: { width: 1100, height: 620 } })
      p.on('pageerror', error => errors.push(error.message))
      await p.goto('http://127.0.0.1:' + server.address().port + '/#qa')
      await p.click('[data-act=skipWelcome]')
      await p.click('[data-act=offline]')
      await p.click('[data-act=launch]')
      await p.waitForFunction(() => check().p?.ground)
      const initial = await p.evaluate(() => check().s.tick)
      await p.keyboard.down('w')
      await p.keyboard.down('j')
      await p.waitForFunction(t => check().s.tick > t + 90, initial, {timeout:15000})
      await p.keyboard.up('j')
      await p.keyboard.up('w')
      const summary = await p.evaluate(() => [check().s.tick, check().audio, check().p.slots[0].n])
      console.log(engine.name(), browser.version(), summary)
      assert.deepEqual(errors, [])
      assert.equal(summary[1].state, "running")
      assert(summary[1].sources > 0 && summary[2] < 30)
    } finally {
      await browser.close()
    }
  }
} finally {
  server.close()
}
