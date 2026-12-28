import { mount, rooms, service } from './admin'
import { balance } from '../shared/balance'
import { Server, Room, Client, matchMaker } from '@colyseus/core'
import { WebSocketTransport } from '@colyseus/ws-transport'
import express from 'express'
import compression from 'compression'
import { createServer } from 'node:http'
import { randomInt } from 'node:crypto'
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
type Member = { style: number[]; id: string; name: string; skin: number; ready: boolean; connected: boolean }
export class Junction extends Room {
  tickMs = 0
  removed = new Set<string>()
  members = new Map<string, Member>()
  host = ''
  phase = 'lobby'
  teams = false
  recover = true
  fill = false
  privateRoom = false
  game?: Game
  phys!: Physics
  pending = new Map<string, Input[]>()
  inputs = new Map<string, Input>()
  limits = new Map<string, { at: number; n: number; chat: number; last: number; seq: number }>()
  countdown = 0
  elapsed = 0
  async onCreate(o: any) {
    if (service.maintenance) throw Error('Maintenance')
    // Each room holds its own physics world. Bound memory on small hosts.
    if (rooms.size >= Number(process.env.MAX_ROOMS || 12)) throw Error('Server busy')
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
        if (type === 'ready' && this.privateRoom) {
          m.ready = !m.ready
          this.lobby()
        }
        if (this.host === id && this.privateRoom) {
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
    const member = {
      id,
      style: styleOf(o?.style),
      name: nickname(o?.name),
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
    this.broadcast('lobby', {
      code: this.roomId,
      balance: balance(),
      announcement: service.announcement,
      private: this.privateRoom,
      phase: this.phase,
      host: this.host,
      members: [...this.members.values()],
      max: this.maxClients,
      teams: this.teams,
      fill: this.fill,
      recover: this.recover,
      countdown: Math.ceil(this.countdown),
    })
  }
  begin() {
    if (this.privateRoom) this.lock()
    this.game = new Game(this.phys, this.teams, ai.difficulty, this.recover)
    for (const l of this.limits.values()) {
      l.seq = -1
      l.last = 0
    }
    for (const m of this.members.values()) {
      this.game.add(m.id, m.name, m.skin).style = m.style
      m.ready = false
    }
    if (this.fill) this.game.fill(this.maxClients - this.members.size)
    this.phase = 'playing'
    this.countdown = 0
    this.inputs.clear()
    this.pending.clear()
    this.lobby()
  }
  simulate() {
    if (this.phase === 'lobby') {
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
      this.broadcast('frame', snap)
    }
    if (!g.s.left) {
      this.phase = 'lobby'
      this.game = undefined
      this.inputs.clear()
      this.pending.clear()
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
    if (!consented && !this.removed.delete(id)) {
      try {
        await this.allowReconnection(c, 10)
        m.connected = true
        this.lobby()
        return
      } catch {}
    }
    this.members.delete(id)
    this.limits.delete(id)
    if (this.host === id) this.host = this.members.keys().next().value || ''
    if (this.game) this.game.s.players = this.game.s.players.filter((p) => p.id !== id)
    this.lobby()
  }
  onDispose() {
    rooms.delete(this)
    this.phys?.free()
  }
}
export async function boot(port = Number(process.env.PORT || 2567), host = process.env.HOST || '0.0.0.0') {
  const app = express(),
    http = createServer(app)
  const allowed = process.env.ORIGINS?.split(',').map((s) => s.trim()) || []
  const accept = (origin?: string, host?: string) =>
    !origin ||
    (!allowed.length && process.env.NODE_ENV !== 'production') ||
    allowed.includes(origin) ||
    // The page served by this process, for example one Render web service.
    (!!host && (origin === 'https://' + host || origin === 'http://' + host))
  matchMaker.controller.getCorsHeaders = (req) => ({
    'Access-Control-Allow-Origin': accept(req.headers.origin, req.headers.host) ? req.headers.origin || '*' : 'null',
    Vary: 'Origin',
  })
  app.use(
    compression({
      filter: (req, res) =>
        String(res.getHeader('Content-Type')).startsWith('model/') || compression.filter(req, res),
    }),
  )
  mount(app)
  app.get('/health', (_, res) => res.json({ ok: true, version: '1.4' }))
  if (process.argv.includes('--play'))
    app.use(
      express.static('dist', {
        setHeaders(res, path) {
          if (path.endsWith('sw.js') || path.endsWith('index.html'))
            res.setHeader('Cache-Control', 'no-cache')
        },
      }),
    )
  const server = new Server({
    transport: new WebSocketTransport({
      server: http,
      maxPayload: 4096,
      verifyClient: (info: { origin: string; req: { headers: { host?: string } } }) =>
        accept(info.origin, info.req.headers.host),
      pingInterval: 5000,
      pingMaxRetries: 3,
    }),
    greet: false,
  })
  server.define('quick', Junction)
  server.define('private', Junction)
  await server.listen(port, host)
  console.log('Junction online', http.address())
  return { server, http }
}
