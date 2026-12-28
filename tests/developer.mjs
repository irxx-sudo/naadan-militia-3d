import { boot } from '../server/index.ts'
import { randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
const dir = mkdtempSync(join(tmpdir(), 'junction-'))
const pass = randomBytes(18).toString('hex')
delete process.env.ADMIN_ORIGIN
process.env.ADMIN_PASSWORD_HASH = execFileSync(process.execPath, ['tools/password.mjs'], { input: pass })
  .toString()
  .trim()
process.env.ADMIN_AUDIT_FILE = join(dir, 'test.log')
process.argv.push('--play')
const { server, http } = await boot(0, '127.0.0.1')
const origin = 'http://127.0.0.1:' + http.address().port,
  url = origin + '/developer'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
})
try {
  const p = await browser.newPage({ serviceWorkers: 'block' })
  p.setDefaultTimeout(9500)
  const errors = []
  p.on('pageerror', (err) => {
    errors.push(err.message)
    console.error(err.message)
  })
  const post = (data, path = '', o = origin, csrf = '') =>
    p.request.post(url + path, { data, headers: { origin: o, 'x-csrf-token': csrf } })
  assert.equal((await post({ action: 'lab' })).status(), 403)
  assert.equal((await post({ password: 'invalid' }, '/login', 'http://other.invalid')).status(), 403)
  await p.goto(url)
  await p.fill('#password', pass)
  await p.click('form button')
  await p.waitForSelector('#metrics:not(:empty)')
  const [cookie] = await p.context().cookies(url)
  assert(cookie.httpOnly && cookie.sameSite === 'Strict')
  assert.equal((await post({ action: 'status' })).status(), 403)
  const csrf = await p.evaluate(() => token)
  assert.equal(
    (await post({ action: 'balance', value: { 'Movement/run': 950 } }, '', origin, csrf)).status(),
    400,
  )
  await p.click('summary')
  await p.fill('[data-key="Movement/run"]','8')
  await p.click('#apply')
  await p.waitForFunction(()=>document.getElementById('notice').textContent.includes('Saved'))
  const status=await post({action:'status'},'',origin,csrf)
  assert.equal((await status.json()).balance['Movement/run'],8)
  await p.click('#maintenance')
  await p.waitForFunction(() => document.getElementById('maintenance').textContent === 'Resume joins')
  await p.click('#maintenance')
  console.log('Origin, authentication, session cookie, CSRF, bounds, monitor and maintenance passed')
  const lab = p.frameLocator('#lab')
  await lab.locator('[data-act=offline]').first().waitFor()
  await p.click('#sandbox')
  await lab.locator('#hud').waitFor()
  for (const id of ['Health', 'Fuel', 'Ammunition', 'Hitboxes', 'Colliders', 'Camera', 'HideHUD'])
    await p.check('#' + id)
  await lab.locator('#hud').waitFor({ state: 'hidden' })
  await p.uncheck('#HideHUD')
  await lab.locator('#hud').waitFor()
  await p.click('#left')
  await p.click('#hero')
  await lab.locator('#heroName').waitFor()
  await p.click('#logout')
  await p.waitForSelector('#password')
  assert.equal((await post({ action: 'status' }, '', origin, csrf)).status(), 403)
  for (let i = 0; i < 6; i++)
    assert.equal((await post({ password: 'invalid' }, '/login')).status(), i === 5 ? 429 : 401)
  const audit = readFileSync(process.env.ADMIN_AUDIT_FILE, 'utf8')
  assert(!audit.includes(pass) && audit.includes('throttled') && audit.includes('logout'))
  assert.deepEqual(errors, [])
  console.log('Local sandbox, debug controls, hero preview, logout, throttling and audit passed')
} finally {
  await browser.close()
  await server.gracefullyShutdown(false)
  rmSync(dir, { recursive: true, force: true })
}
