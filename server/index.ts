import { mountSocial, redeem, finish, active, excluded } from './social'
import { mount, rooms, service } from './admin'
import { balance } from '../shared/balance'
import { Server, Room, Client, matchMaker } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import express from 'express'
import { createServer } from 'node:http'
import { randomInt, randomUUIDv7 } from 'node:crypto'
import { readFileSync, existsSync } from 'node:fs'
import { Game } from '../shared/sim'
import { physics, Physics } from '../shared/physics'
import { ai, rules, validate, Input, nickname } from '../shared/config'
import { styleOf } from '../shared/style'
import lines from '../shared/dialogues.json'
const geometry = readFileSync(
  existsSync('server-dist/map_colliders.glb')
    ? 'server-dist/map_colliders.glb'
    : 'public/models/map_colliders.glb',
)
const validChat = new Set(lines.map((v) => v.id).filter(Boolean))
type Member = {
  challenger: boolean
  user?: string
  level?: number
  lastText?: string
  style: number[]
  id: string
  name: string
  skin: number
  ready: boolean
  connected: boolean
}
export class Junction extends Room {
  tickMs = 0
  restricted = false
  searching = false
  cancelSearch() {
    this.searching = false
    this.countdown = 0
    for (const [id, m] of this.members)
      if (m.challenger) {
        this.removed.add(id)
        this.clients.find((c) => c.sessionId === id)?.leave(4003)
      }
    this.lobby()
  }
  get squadSize() {
    return [...this.members.values()].filter((m) => !m.challenger).length
  }
  get recruiting() {
    return (
      this.phase === 'lobby' &&
      this.searching &&
      this.members.size < (this.teams ? this.squadSize * 2 : this.maxClients)
    )
  }
  removed = new Set<string>()
  members = new Map<string, Member>()
  host = ''
  phase = 'lobby'
  teams = false
  recover = true
  fill = false
  privateRoom = false
  game?: Game
  roundId = ''
  streaks = new Map<string, number>()
  best = new Map<string, number>()
  phys!: Physics
  pending = new Map<string, Input[]>()
  inputs = new Map<string, Input>()
  limits = new Map<string, { at: number; n: number; chat: number; last: number; seq: number }>()
  countdown = 0
  elapsed = 0
  async onCreate(o: any) {
    if (service.maintenance) throw Error('Maintenance')
    this.privateRoom = this.roomName === 'private'
    this.roomId = Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[randomInt(31)]).join('')
    this.maxClients = 8
    if (this.privateRoom) {
      await this.setPrivate(true)
      this.settings(o)
    }
    this.phys = await physics(geometry)
    rooms.add(this)
    this.onMessage('*', (c, type, v) => {
      const id = c.sessionId,
        m = this.members.get(id),
        l = this.limits.get(id),
        now = Date.now()
      if (!m || !l || !m.connected) return
      if (now - l.at > 1000) {
        l.at = now
        l.n = 0
      }
      if (++l.n > 65) {
        if (l.n > 170) c.leave(4001)
        return
      }
      if (type === 'ping' && Number.isFinite(v)) {
        c.send('pong', v)
        return
      }
      if (type === 'sync') {
        this.lobby()
        return
      }
      if (this.phase !== 'playing') {
        if (m.challenger) return
        if (this.searching) {
          if (id === this.host && type === 'cancelSearch') this.cancelSearch()
          return
        }
        if (
          type === 'search' &&
          id === this.host &&
          this.privateRoom &&
          !this.restricted &&
          this.members.size < this.maxClients &&
          this.members.size <= 4 &&
          (!this.teams || this.members.size * 2 <= this.maxClients) &&
          [...this.members.values()].every((p) => !p.challenger && p.connected && (p.ready || p.id === id))
        ) {
          this.searching = true
          this.lobby()
          return
        }
        if (this.privateRoom && type === 'squad' && typeof v === 'string' && now - l.chat >= 1000) {
          const text = v
            .replace(/[\u0000-\u001f\u007f\u202a-\u202e]/g, ' ')
            .trim()
            .slice(0, 320)
          if (!text || text === m.lastText) return
          l.chat = now
          m.lastText = text
          excluded(m.user)
            .then((skip) => {
              if (this.phase !== 'lobby' || this.searching || !this.members.has(id)) return
              for (const peer of this.clients) {
                if (this.members.get(peer.sessionId)?.challenger) continue
                const user = this.members.get(peer.sessionId)?.user
                if (!user || !skip.has(user)) peer.send('squad', { id, name: m.name, text, at: now })
              }
            })
            .catch(() => c.send('notice', 'Chat unavailable'))
        }
        if (type === 'outfit' && [0, 1, 2, 3].includes(v?.skin)) {
          m.skin = v.skin
          m.style = styleOf(v.style)
          m.ready = false
          this.lobby()
        }
        if (type === 'ready' && this.privateRoom) {
          m.ready = !m.ready
          this.lobby()
        }
        if (this.host === id && this.privateRoom) {
          if (type === 'privacy' && m.user) {
            this.restricted = !this.restricted
            this.lobby()
          }
          if (typeof v === 'string' && id !== v && this.members.get(v)?.connected) {
            if (type === 'leader') {
              this.host = v
              if (!this.members.get(v)?.user) this.restricted = false
              this.lobby()
            }
            if (type === 'kick') {
              this.removed.add(v)
              this.clients.find((peer) => peer.sessionId === v)?.leave(4002)
            }
          }
          if (type === 'options' && v && this.phase !== 'playing') {
            this.settings(v)
            this.lobby()
          }
          if (
            type === 'start' &&
            [...this.members.values()].every((p) => p.connected && (p.id === id || p.ready)) &&
            (this.members.size > 1 || this.fill)
          )
            this.begin()
        }
        return
      }
      if (type === 'input') {
        const u = validate(v)
        if (!u || u.seq <= l.seq) return
        const list = this.pending.get(id) ?? []
        // One command per physics step. Bound backlog after stalls or abusive bursts.
        if (list.length >= 4) list.shift()
        list.push(u)
        this.pending.set(id, list)
        l.last = now
        l.seq = u.seq
      } else if (
        type === 'chat' &&
        typeof v === 'string' &&
        validChat.has(v) &&
        now - l.chat > rules.chat * 1000
      ) {
        l.chat = now
        const players = this.game!.s.players,
          p = players.find((p) => p.id === id)
        if (p)
          for (const client of this.clients)
            if (!this.teams || players.some((q) => q.id === client.sessionId && q.team === p.team))
              client.send('chat', { id, line: v })
      }
    })
    this.setSimulationInterval((ms) => {
      this.elapsed += Math.min(ms, 160)
      while (this.elapsed >= 1000 * rules.dt) {
        this.elapsed -= 1000 * rules.dt
        const before = performance.now()
        this.simulate()
        this.tickMs = 0.9 * this.tickMs + 0.1 * (performance.now() - before)
      }
    }, 1000 * rules.dt)
  }
  settings(o: any) {
    if (Number.isInteger(o?.max) && o.max >= Math.max(2, this.members.size) && o.max <= 8)
      this.maxClients = o.max
    this.teams = o?.teams === true
    this.recover = o?.recover !== false
    this.fill = o?.fill === true
  }
  onJoin(c: Client, o: any) {
    if (service.maintenance) throw Error('Maintenance')
    let id = c.sessionId
    if (this.privateRoom && (this.searching !== !!o?.challenge || (this.searching && !this.recruiting)))
      throw Error('Queue changed')
    const account = redeem(o?.ticket)
    if (this.restricted && account?.permit !== this.roomId) throw Error('Invitation required')
    const member = {
      challenger: this.searching,
      user: account?.id,
      level: account?.level,
      id,
      style: styleOf(o?.style),
      name: account?.name || nickname(o?.name),
      skin: [0, 1, 2, 3].includes(o?.skin) ? o.skin : 0,
      ready: false,
      connected: true,
    }
    this.members.set(id, member)
    this.limits.set(id, { at: Date.now(), n: 0, seq: -1, last: 0, chat: 0 })
    if (!this.host) this.host = id
    if (this.phase === 'playing') this.game!.add(id, member.name, member.skin).style = member.style
    else if (!this.privateRoom && this.members.size >= 2 && !this.countdown) this.countdown = 6
    this.lobby()
  }
  lobby() {
    for (const p of this.members.values())
      if (p.user)
        active.set(p.user, {
          room: this.roomId,
          playing: this.phase === 'playing',
          host: this.privateRoom && this.host === p.id,
          open:
            this.privateRoom &&
            this.phase === 'lobby' &&
            !this.restricted &&
            !this.searching &&
            this.members.size < this.maxClients,
          connected: p.connected,
        })
    this.broadcast('lobby', {
      searching: this.searching,
      restricted: this.restricted,
      code: this.roomId,
      balance: balance(),
      announcement: service.announcement,
      private: this.privateRoom,
      phase: this.phase,
      host: this.host,
      members: [...this.members.values()].map(({ lastText, ...p }) => p),
      max: this.maxClients,
      teams: this.teams,
      fill: this.fill,
      recover: this.recover,
      countdown: Math.ceil(this.countdown),
    })
  }
  begin() {
    if (this.privateRoom) this.lock()
    this.roundId = randomUUIDv7()
    this.streaks.clear()
    this.best.clear()
    this.game = new Game(this.phys, this.teams, ai.difficulty, this.recover)
    for (const l of this.limits.values()) {
      l.seq = -1
      l.last = 0
    }
    for (const m of this.members.values()) {
      this.game.add(m.id, m.name, m.skin).style = m.style
      m.ready = false
    }
    if (this.fill && !this.searching) this.game.fill(this.maxClients - this.members.size)
    // A co-op party of up to four can enter TDM as one side against a full bot team.
    if (
      this.teams &&
      this.privateRoom &&
      (this.searching || (this.fill && this.members.size <= this.maxClients / 2))
    ) {
      const ordered = this.game.s.players
      ordered.forEach((p, i) => (p.team = i < Math.floor(ordered.length / 2) ? 1 : 2))
      for (const p of ordered) this.game.spawn(p)
    }
    this.phase = 'playing'
    this.countdown = 0
    this.inputs.clear()
    this.pending.clear()
    this.lobby()
  }
  simulate() {
    if (this.phase === 'lobby') {
      if (this.searching) {
        const enough =
          this.members.size > this.squadSize &&
          (!this.teams || this.members.size === this.squadSize * 2) &&
          [...this.members.values()].every((p) => p.connected)
        if (!enough) {
          if (this.countdown) {
            this.countdown = 0
            this.lobby()
          }
          return
        }
        if (!this.countdown) {
          this.countdown = 5
          this.lobby()
        }
        const previous = Math.ceil(this.countdown)
        this.countdown -= rules.dt
        if (this.countdown <= 0) this.begin()
        else if (Math.ceil(this.countdown) !== previous) this.lobby()
        return
      }
      if (!this.privateRoom && this.countdown) {
        if (this.members.size < 2) {
          this.countdown = 0
          this.lobby()
          return
        }
        const prev = Math.ceil(this.countdown)
        this.countdown -= rules.dt
        if (this.countdown <= 0) this.begin()
        else if (prev !== Math.ceil(this.countdown)) this.lobby()
      }
      return
    }
    const g = this.game!,
      now = Date.now()
    for (const [id, l] of this.limits) {
      const list = this.pending.get(id)
      if (now - l.last > 250) {
        // A network gap cannot acknowledge a deliberate release after depletion.
        const prev = this.inputs.get(id)
        if (prev && (!prev.missing || prev.aim || prev.crouch || prev.sprint))
          this.inputs.set(id, {
            ...prev,
            missing: true,
            x: 0,
            z: 0,
            fly: false,
            fire: false,
            aim: false,
            crouch: false,
            sprint: false,
          })
        this.pending.delete(id)
      } else if (list?.length) {
        // Keep one packet of headroom at stream start to absorb a late browser frame.
        if (this.inputs.has(id) || list.length > 1 || now - l.last >= rules.dt * 1000)
          this.inputs.set(id, list.shift()!)
      } else if (this.inputs.has(id)) {
        // Never extrapolate thrust or movement across an unacknowledged gap.
        const u = this.inputs.get(id)!
        this.inputs.set(id, { ...u, x: 0, z: 0, fly: false, fire: false, missing: true })
      }
    }
    g.step(this.inputs)
    for (const u of this.inputs.values()) {
      u.takeWeapon = u.use = u.melee = u.jump = u.reload = false
      u.slot = -1
    }
    if (g.s.tick % 2 === 0 || !g.s.left) {
      const snap = { s: g.s, events: g.drain() }
      for (const e of snap.events) if (e.kind === 'kill' && e.victim) {
        const n = (this.streaks.get(e.id) || 0) + 1
        this.streaks.set(e.id, n)
        this.streaks.set(e.victim, 0)
        this.best.set(e.id, Math.max(n, this.best.get(e.id) || 0))
      }
      this.broadcast('frame', snap)
    }
    if (!g.s.left) {
      finish(g.s, [...this.members.values()], this.roundId, this.best)
      this.phase = 'lobby'
      this.game = undefined
      this.inputs.clear()
      this.pending.clear()
      if (this.searching) this.cancelSearch()
      if (this.privateRoom) this.unlock()
      else if (this.members.size >= 2) this.countdown = 15
      this.lobby()
    }
  }
  async onLeave(c: Client, consented: boolean) {
    const id = c.sessionId,
      m = this.members.get(id)
    if (!m) return
    m.connected = false
    this.pending.delete(id)
    this.inputs.delete(id)
    this.lobby()
    const removed = this.removed.delete(id)
    if (!consented && !removed) {
      try {
        await this.allowReconnection(c, 10)
        m.connected = true
        this.lobby()
        return
      } catch {}
    }
    if (this.searching && this.phase === 'lobby' && !m.challenger) this.cancelSearch()
    if (m.user) active.delete(m.user)
    this.members.delete(id)
    this.limits.delete(id)
    if (this.host === id)
      this.host =
        [...this.members.values()].find((p) => p.connected && !p.challenger)?.id ||
        [...this.members.values()].find((p) => !p.challenger)?.id ||
        ''
    if (!this.members.get(this.host)?.user) this.restricted = false
    if (this.game) this.game.s.players = this.game.s.players.filter((p) => p.id !== id)
    this.lobby()
  }
  onDispose() {
    for (const p of this.members.values()) if (p.user) active.delete(p.user)
    rooms.delete(this)
    this.phys?.free()
  }
}
export async function boot(port = Number(process.env.PORT || 2567), host = process.env.HOST || '0.0.0.0') {
  const app = express(),
    http = createServer(app)
  const allowed = [process.env.RENDER_EXTERNAL_URL, ...(process.env.ORIGINS || '').split(',')]
    .map((s) => s?.trim().replace(/\/$/, ''))
    .filter(Boolean)
  const accept = (origin?: string) =>
    !origin || (!allowed.length && process.env.NODE_ENV !== 'production') || allowed.includes(origin)
  matchMaker.controller.getCorsHeaders = (req) => ({
    'Access-Control-Allow-Origin': req.headers.origin && accept(req.headers.origin) ? req.headers.origin : 'https://denied.invalid',
    Vary: 'Origin',
  })
  app.use((req, res, next) => {
    const origin = req.get('origin')
    if (origin && !accept(origin)) {
      res.sendStatus(403)
      return
    }
    if (origin) {
      res.vary('Origin')
      res.set('Access-Control-Allow-Origin', origin)
      res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization')
      res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204)
      return
    }
    next()
  })
  mount(app)
  const dbHealth = mountSocial(app)
  app.get('/api/opponents', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ room: [...rooms].find((r) => r.recruiting)?.roomId })
  })
  app.get('/health', async (_req, res) => {
    let players = 0
    for (const r of rooms) players += r.members.size
    res.set('Cache-Control', 'no-store').json({
      ok: true,
      version: '1.6.1',
      uptime: Math.round(process.uptime()),
      rooms: rooms.size,
      players,
      maintenance: service.maintenance,
      db: await dbHealth(),
    })
  })
  if (process.argv.includes('--play')) {
    function cache(res: import('node:http').ServerResponse, path: string) {
      res.setHeader(
        'Cache-Control',
        path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
      )
    }
    // Keep the original URL, MIME type and uncompressed fallback for range requests.
    const compressed = express.static('server-dist/br', {
      setHeaders(res, path) {
        cache(res, path)
        res.setHeader('Content-Encoding', 'br')
      },
    })
    app.use((req, res, next) => {
      if (!/\.(glb|js|css|json)$/.test(req.path)) return next()
      res.vary('Accept-Encoding')
      if (
        req.headers['accept-encoding'] &&
        !req.headers.range &&
        req.acceptsEncodings('br', 'identity') === 'br'
      )
        return compressed(req, res, next)
      next()
    })
    app.use(express.static('dist', { setHeaders: cache }))
  }
  const server = new Server({
    transport: new WebSocketTransport({
      server: http,
      maxPayload: 4096,
      verifyClient: (info: { origin: string }) => accept(info.origin),
      pingInterval: 5000,
      pingMaxRetries: 3,
    }),
    gracefullyShutdown: false,
    greet: false,
  })
  server.define('quick', Junction)
  server.define('private', Junction)
  await server.listen(port, host)
  console.log('Junction online', http.address())
  let closing = false
  const shutdown = (signal: string) => {
    if (closing) return
    closing = true
    console.log('Junction shutting down on', signal)
    Promise.resolve(server.gracefullyShutdown(false))
      .catch(() => {})
      .finally(() => process.exit(0))
    setTimeout(() => process.exit(0), 5000).unref()
  }
  process.once('SIGTERM', () => shutdown('SIGTERM'))
  process.once('SIGINT', () => shutdown('SIGINT'))
  return { server, http }
}
