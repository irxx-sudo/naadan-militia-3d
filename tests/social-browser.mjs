import { rooms } from '../server/admin.ts'
// Isolated identities and intercepted auth transport. Never uses a hosted provider.
import { PGlite } from '@electric-sql/pglite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { social } from '../server/social.ts'
import { boot } from '../server/index.ts'
import { createServer } from 'vite'
delete process.env.SUPABASE_SERVICE_ROLE_KEY
process.env.VITE_SUPABASE_URL = 'https://localtest.invalid'
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'local-fixture'
process.env.VITE_SERVER_URL = 'ws://127.0.0.1:2693'
const { server } = await boot(2693, '127.0.0.1')
const vite = await createServer({
  server: { port: 2694, host: '127.0.0.1', strictPort: true },
  envFile: false,
})
await vite.listen()
const db = new PGlite()
await db.exec(readFileSync('migrations/001_social.sql', 'utf8'))
await db.exec(readFileSync('migrations/003_v161_beta.sql', 'utf8'))
const browser = await chromium.launch({
  channel: 'chrome',
  args: [
    '--mute-audio',
    '--enable-unsafe-swiftshader',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--disable-backgrounding-occluded-windows',
  ],
})
const errors = []
const socialClick = (p, a) =>
  p
    .locator('[data-social="' + a + '"]')
    .first()
    .click()
const click = (p, a) =>
  p
    .locator('[data-act="' + a + '"]')
    .first()
    .click()
const shot = async (p, n) => {
  if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT + n + '.png' })
}
async function user(name) {
  const id = randomUUID(),
    token = randomUUID()
  const p = await browser.newPage({ viewport: { width: 1152, height: 650 } })
  p.setDefaultTimeout(18000)
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.log(e.message)
  })
  await p.route('https://localtest.invalid/**', (r) =>
    r.fulfill({
      json: {
        access_token: token,
        token_type: 'bearer',
        expires_in: 3600,
        refresh_token: randomUUID(),
        user: { id },
      },
    }),
  )
  await p.route('**/api/social', async (r) => {
    const b = r.request().postDataJSON()
    if (r.request().headers().authorization !== 'Bearer ' + token) return r.fulfill({ status: 401 })
    try {
      await r.fulfill({ json: await social(db, id, b) })
    } catch (e) {
      console.log(b.op, e.message)
      await r.fulfill({ status: 400, json: { error: e.message } })
    }
  })
  await p.goto('http://127.0.0.1:2694/')
  await p.evaluate(() =>
    localStorage.setItem('junction.v1', JSON.stringify({ onboarded: true, played: 6, style: [2] })),
  )
  await p.reload()
  await p.click('[data-login=email]')
  await p.fill('[name=email]', name + '@test.invalid')
  await p.fill('[name=password]', randomUUID())
  await p.click('button[value=email]')
  await p.fill('[name=name]', name)
  await p.click('form button.primary')
  await p.waitForSelector('.home')
  const me = await social(db, id, { op: 'me' })
  assert.equal(me.save.local.played, 6)
  assert.equal(me.save.heroes.length, 1)
  return p
}
let a, b
try {
  a = await user('TeaMaster')
  b = await user('BusDriver')
  for (const prefix of ['?', '#']) {
    await a.goto('about:blank') // A provider redirect loads a new document, even with a hash.
    await a.goto('http://127.0.0.1:2694/' + prefix + 'error=access_denied')
    await a.getByText(/Sign-in was cancelled or denied/).waitFor()
    assert.equal(a.url(), 'http://127.0.0.1:2694/')
    await a.getByRole('button', { name: /play as guest/i }).waitFor()
  }
  await a.goto('http://127.0.0.1:2694/?recover=1')
  await a.getByText(/Sign-in link invalid/).waitFor()
  assert.equal(await a.locator('[autocomplete=new-password]').count(), 0)
  assert.equal(new URL(a.url()).search, '')
  await a.click('[data-login=email]')
  await a.fill('[name=email]', 'TeaMaster@test.invalid')
  await a.click('button[value=recover]')
  await a.getByText(/Check your email/).waitFor()
  await a.goto('http://127.0.0.1:2694/?recover=1&code=local-test')
  await a.locator('[autocomplete=new-password]').waitFor()
  assert.equal(new URL(a.url()).search, '')
  console.log('Recovery requires PKCE exchange and clears the callback')
  await a.reload()
  await a.waitForSelector('body[data-account] .home')
  await click(a, 'friends')
  await a.fill('#find', 'BusDriver')
  await a.press('#find', 'Enter')
  await socialClick(a, 'request')
  await click(b, 'friends')
  await socialClick(b, 'accept')
  await socialClick(b, 'messages')
  const message = 'മച്ചാനേ 🌴 <img src=x>'
  await b.fill('#compose input', message)
  await b.press('#compose input', 'Enter')
  await socialClick(a, 'messages')
  await a.getByText(message, { exact: false }).first().waitFor()
  assert.equal(await a.locator('#thread img').count(), 0)
  await shot(a, 'friends')
  console.log('Guest migration, search, request, acceptance, private message and safe Unicode passed')
  for (const p of [a, b]) await socialClick(p, 'close')
  await click(a, 'rooms')
  await click(a, 'create')
  await click(a, 'privacy')
  await click(a, 'friends')
  await socialClick(a, 'invite')
  await a.getByText(/Invitation sent/).waitFor()
  await socialClick(a, 'close')
  await click(b, 'friends')
  await socialClick(b, 'enter')
  await a.waitForFunction(() => document.querySelectorAll('.partyTag').length === 2)
  await click(b, 'characters')
  await click(b, 'skin3')
  await click(b, 'home')
  await a.waitForSelector('.pill img[src*="shibu"]')
  await a.waitForTimeout(1200)
  await shot(a, 'squad')
  for (const p of [a, b]) await click(p, 'squad')
  await a.fill('#compose input', message)
  await a.press('#compose input', 'Enter')
  await b.getByText(message, { exact: false }).first().waitFor()
  console.log('Invite-only join, animated roster, outfit change and squad chat passed')
  for (const p of [a, b]) await socialClick(p, 'close')
  await a.locator('[data-act^=leader-]').click()
  await click(a, 'ready')
  await click(b, 'start')
  for (const p of [a, b]) await p.waitForSelector('#hud:visible')
  console.log('Leader transfer, ready check and match start passed')
  const match = [...rooms][0]
  match.game.s.left = 0.08
  for (const p of [a, b]) await click(p, 'lobby')
  await b.waitForFunction(() => document.querySelectorAll('.partyTag').length === 2)
  await b.locator('[data-act^=kick-]').click()
  await a.waitForSelector('.home')
  await b.waitForFunction(() => document.querySelectorAll('.partyTag').length === 1)
  console.log('Session restored, accelerated end, same-room return and leader kick passed')
  assert.deepEqual(errors, [])
} catch (e) {
  for (const [i, p] of [a, b].entries())
    if (p) {
      await shot(p, 'social-fail' + i)
      console.log((await p.locator('body').innerText()).slice(-330))
    }
  throw e
} finally {
  await browser.close()
  await vite.close()
  await server.gracefullyShutdown(false)
  await db.close()
}
