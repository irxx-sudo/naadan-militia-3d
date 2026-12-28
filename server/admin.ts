import express from 'express'
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { appendFileSync } from 'node:fs'
import { balance, bounds, tune } from '../shared/balance'
import type { Junction } from './index'
import { consolePage } from './console'
export const rooms = new Set<Junction>()
export const service = { maintenance: false, announcement: '' }
const token = () => randomBytes(32).toString('hex')
function compare(pass: string, stored: string) {
  const [, salt, key] = stored.split('$')
  return new Promise<boolean>((done) =>
    scrypt(
      pass,
      Buffer.from(salt, 'hex'),
      64,
      { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
      (err, v) => done(!err && timingSafeEqual(v, Buffer.from(key, 'hex'))),
    ),
  )
}
export function mount(app: express.Express) {
  const hash = process.env.ADMIN_PASSWORD_HASH || ''
  const attempts = new Map<string, number[]>(),
    sessions = new Map<string, { expires: number; csrf: string }>()
  let busy = false
  app.use('/developer', express.json({ limit: '12kb' }), async (req, res) => {
    const ip = req.socket.remoteAddress || '',
      now = Date.now(),
      origin = process.env.ADMIN_ORIGIN
    const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(ip)
    const host = req.get('host') || ''
    const expected = origin || 'http://' + host
    const secure = !!origin
    res.set('Cache-Control', 'no-store').set('X-Frame-Options', 'DENY').set('Referrer-Policy', 'no-referrer')
    if (
      !/^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/.test(hash) ||
      !local ||
      (origin
        ? !origin.startsWith('https://') ||
          origin !== 'https://' + host ||
          req.get('x-forwarded-proto') !== 'https'
        : !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host))
    )
      return res.sendStatus(404)
    const cookie = secure ? '__Host-nmdev' : 'nmdev'
    const id =
      req.headers.cookie
        ?.split('; ')
        .find((v) => v.startsWith(cookie + '='))
        ?.slice(cookie.length + 1) || ''
    for (const [k, v] of sessions) if (v.expires <= now) sessions.delete(k)
    const session = sessions.get(id)
    const nonce = token()
    res.set(
      'Content-Security-Policy',
      "default-src 'none'; frame-src 'self'; connect-src 'self'; style-src 'nonce-" +
        nonce +
        "'; script-src 'nonce-" +
        nonce +
        "'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    )
    function audit(action: string, detail = '') {
      appendFileSync(
        process.env.ADMIN_AUDIT_FILE || 'developer-audit.log',
        JSON.stringify({ at: new Date().toISOString(), ip, action, detail }) + '\n',
        { mode: 0o600 },
      )
    }
    const opts = { secure, httpOnly: true, sameSite: 'strict' as const, path: secure ? '/' : '/developer' }
    if (req.method === 'GET' && req.path === '/')
      return res.type('html').send(consolePage(nonce, session?.csrf))
    if (req.method !== 'POST' || req.get('origin') !== expected || !req.is('application/json') || !req.body)
      return res.sendStatus(403)
    try {
      if (req.path === '/login') {
        const recent = (attempts.get(ip) || []).filter((t) => now - t < 60000)
        if (busy || recent.length >= 5) {
          audit('throttled')
          return res.sendStatus(429)
        }
        attempts.set(ip, [...recent, now])
        const pass = req.body.password
        busy = true
        let valid = false
        try {
          valid = typeof pass === 'string' && pass.length <= 256 && (await compare(pass, hash))
        } finally {
          busy = false
        }
        audit(valid ? 'login' : 'denied')
        if (!valid) return res.sendStatus(401)
        attempts.delete(ip)
        sessions.delete(id)
        const sid = token(),
          maxAge = 1800000
        sessions.set(sid, { csrf: token(), expires: now + maxAge })
        res.cookie(cookie, sid, { ...opts, maxAge })
        return res.json({ ok: true })
      }
      if (!session || req.get('x-csrf-token') !== session.csrf) return res.sendStatus(403)
      const { action, code, player, value } = req.body
      if (req.path !== '/' || typeof action !== 'string') return res.sendStatus(404)
      if (action !== 'status')
        audit(action.slice(0, 32), JSON.stringify({ code, player, value }).slice(0, 4096))
      const room = [...rooms].find((r) => r.roomId === code)
      switch (action) {
        case 'logout':
          sessions.delete(id)
          res.clearCookie(cookie, opts)
          return res.json({ ok: true })
        case 'balance':
          if ([...rooms].some((r) => r.game)) return res.status(409).send('Finish active matches first')
          if (!tune(value)) return res.sendStatus(400)
          for (const r of rooms) r.lobby()
          break
        case 'maintenance':
          service.maintenance = value === true
          break
        case 'announce':
          service.announcement = String(value).slice(0, 120)
          for (const r of rooms) r.broadcast('notice', service.announcement)
          break
        case 'close':
          if (!room) return res.sendStatus(404)
          await room.disconnect()
          break
        case 'kick': {
          const client = room?.clients.find((c) => c.sessionId === player)
          if (!client || !room) return res.sendStatus(404)
          room.removed.add(client.sessionId)
          client.leave(4002)
          break
        }
        case 'lab':
          return res.json({ ok: true, balance: balance() })
        case 'status':
          break
        default:
          return res.sendStatus(400)
      }
      return res.json({
        version: '1.4',
        memory: Math.round(process.memoryUsage().rss / 1048576),
        ...service,
        bounds,
        balance: balance(),
        rooms: [...rooms].map((r) => ({
          code: r.roomId,
          phase: r.phase,
          tick: r.tickMs,
          bots: r.game?.bots.size || 0,
          players: [...r.members.values()].filter((m) => m.connected).map((m) => [m.id, m.name]),
        })),
      })
    } catch {
      return res.sendStatus(500)
    }
  })
}
