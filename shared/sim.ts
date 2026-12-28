import { regions, multiplier, Region } from './regions'
import { sight, barrel } from './aim'
import { Physics } from './physics'
import { Bot } from './bots'
import {
  V,
  Input,
  Player,
  add,
  dist,
  unit,
  sub,
  forward,
  up,
  clamp,
  empty,
  player,
  pickups,
  spawns,
  clip,
  guns,
  rules,
} from './config'
const dt = rules.dt,
  dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export type FX = {
  kind: string
  id: string
  p: V
  to?: V
  w?: number
  victim?: string
  amount?: number
  impact?: boolean
  parts?: Region[]
  hp?: number
}
type Orb = { id: string; w: number; p: V; v: V; left: number }
export type State = {
  tick: number
  left: number
  players: Player[]
  drops: number[]
  orbs: Orb[]
  teams: number[]
}
export const same = (a: Player, b: Player) => a.team !== 0 && a.team === b.team
export const ranked = (s: State) => [...s.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
export function result(s: State, id: string) {
  const p = s.players.find((p) => p.id === id)!,
    r = ranked(s)
  if (p.team)
    return s.teams[0] === s.teams[1]
      ? 'Draw'
      : s.teams[p.team - 1] > s.teams[2 - p.team]
        ? 'Victory'
        : 'Defeat'
  return r[0]?.kills === r[1]?.kills &&
    r[0].deaths === r[1].deaths &&
    r[0]?.kills === p.kills &&
    r[0].deaths === p.deaths
    ? 'Draw'
    : r[0]?.id === id
      ? 'Victory'
      : 'Defeat'
}
export class Game {
  s: State = {
    tick: 0,
    left: rules.seconds,
    players: [],
    drops: pickups.map(() => 0),
    orbs: [],
    teams: [0, 0],
  }
  pool: Orb[] = []
  events: FX[] = []
  bots = new Map<string, Bot>()
  constructor(
    public phys: Physics,
    public teams = false,
    public difficulty = 1,
    public recover = true,
  ) {}
  add(id: string, name: string, skin: number, bot = false) {
    if (this.s.players.length >= rules.max || this.s.players.some((p) => p.id === id))
      throw Error('Room full')
    const count = this.s.players.filter((p) => p.team === 1).length
    const p = player(id, name, skin, bot, this.teams ? (count * 2 <= this.s.players.length ? 1 : 2) : 0)
    this.spawn(p)
    this.s.players.push(p)
    if (bot) this.bots.set(id, new Bot(this.difficulty))
    return p
  }
  fill(n: number) {
    for (let i = 0; i < n; i++)
      this.add(
        'bot' + i,
        'BOT ' + ['Appu', 'Manu', 'Leela', 'Sasi', 'Ravi', 'Asha', 'Gopi'][i],
        (i + 1) % 4,
        true,
      )
  }
  spawn(p: Player) {
    const alive = this.s.players.filter((o) => o !== p && !o.dead)
    const best = spawns
      .map((a) => {
        let nearest = 60,
          exposure = 0
        for (const o of alive) {
          const r = dist(a, o.p)
          nearest = Math.min(nearest, r)
          if (!same(p, o) && r < 50 && this.phys.ray(up(a), unit(sub(o.p, a)), r) >= r - 0.02) exposure += 1
        }
        return { a, score: nearest - Math.max(0, 12 - nearest) * 10 - exposure * 12 + Math.random() * 3 }
      })
      .sort((a, b) => b.score - a.score)[0].a
    Object.assign(p, player(p.id, p.name, p.skin, p.bot, p.team), {
      style: p.style,
      kills: p.kills,
      deaths: p.deaths,
      ack: p.ack,
      p: up(best, 0.04),
      yaw: Math.atan2(-best[0], best[2]),
      protected: rules.protect,
      born: this.s.tick,
      hurtTick: this.s.tick,
    })
  }
  fx(kind: string, o: Player, extra: Partial<FX> = {}) {
    this.events.push({ kind, id: o.id, p: o.p, ...extra })
  }
  hurt(o: Player, t: Player, n: number, w = o.slots[o.slot].id, parts: Region[] = [], source = o.p) {
    if (o.dead || t.dead || t.protected || t === o || same(t, o)) return
    if (w === 2) n = Math.min(n, guns[2].dmg * 8)
    const dir = unit(sub(source, t.p))
    if (t.blocking && dot(dir, forward(t.yaw)) > 0) {
      const soak = Math.min(t.shield, n * 0.5)
      t.shield -= soak
      n -= soak
      this.fx('shield', t)
    }
    n = Math.min(t.hp, Math.round(n))
    if (!n) return
    t.hurtTick = this.s.tick
    t.hp = Math.max(0, t.hp - n)
    this.fx('hit', o, { p: up(t.p, 1), victim: t.id, amount: n, w, parts, hp: t.hp })
    if (!t.hp) {
      t.dead = rules.respawn
      t.killer = o.name
      t.fatalWeapon = w
      t.deathTick = this.s.tick
      t.deaths++
      t.flying = false
      t.reload = 0
      t.blocking = false
      o.kills++
      if (o.team) this.s.teams[o.team - 1]++
      this.fx('kill', o, { p: t.p, victim: t.id, w })
    }
  }
  shoot(p: Player, u: Input) {
    if (p.dead) return
    const stock = p.slots[p.slot],
      w = u.melee ? 5 : stock.id,
      g = guns[w]
    if (!u.melee && !stock.n) {
      this.reload(p)
      return
    }
    if (!u.melee) stock.n--
    p.hurtTick = this.s.tick
    p.protected = 0
    p.cool = g.rate
    p.actionTime = w === 5 ? 0.42 : 0.2
    p.action = w === 5 ? 'melee' : 'Shoot'
    const { eye, d: look, pivot } = sight(this.phys, p, u.yaw, u.pitch)
    const target = trace(this.phys, this.s.players, p, p.bot ? eye : pivot, look, g.range + 2).end
    const { tip, hand, d: axis } = barrel(p, w, target, u.yaw, u.pitch)
    const spr = g.spread * (u.aim && w !== 2 ? 0.3 : 1)
    // Never let a muzzle protruding beyond cover bypass the obstruction.
    let a = eye
    if (w !== 5) {
      for (const point of [hand, tip]) {
        const length = dist(a, point)
        const hit = trace(this.phys, this.s.players, p, a, unit(sub(point, a)), length)
        if (hit.l < length || hit.victim) {
          this.fx('fire', p, { p: eye, to: hit.end, w, impact: true })
          if (g.speed) this.blast(p, w, add(hit.end, unit(sub(a, point)), 0.025), hit.victim)
          else if (hit.victim) {
            const parts = Array<Region>(w === 2 ? 8 : 1).fill(hit.part)
            this.hurt(p, hit.victim, g.dmg * parts.length * multiplier[hit.part], w, parts)
          }
          return
        }
        a = point
      }
    }
    const central = w === 5 ? look : axis
    const impacts = new Map<Player, Region[]>()
    for (let n = 0; n < (w === 2 ? 8 : 1); n++) {
      const d = forward(
        Math.atan2(central[0], -central[2]) + (Math.random() * 2 - 1) * spr,
        Math.asin(central[1]) + (Math.random() * 2 - 1) * spr,
      )
      if (g.speed) {
        const orb = this.pool.pop() ?? { id: '', w, p: a, v: [0, 0, 0], left: 0 }
        orb.id = p.id
        orb.w = w
        orb.p = a
        orb.left = g.range / g.speed
        for (let j = 0; j < 3; j++) orb.v[j] = d[j] * g.speed
        this.s.orbs.push(orb)
        this.fx('fire', p, { p: a, w })
        break
      }
      const { end, victim, l, part } = trace(
        this.phys,
        this.s.players,
        p,
        a,
        d,
        g.range,
        w === 5 ? 0.95 : 0.42,
      )
      this.fx(n ? 'trail' : 'fire', p, { p: a, to: end, w, impact: l < g.range })
      if (victim) impacts.set(victim, [...(impacts.get(victim) ?? []), part])
    }
    for (const [victim, parts] of impacts)
      this.hurt(
        p,
        victim,
        w === 5 ? g.dmg : g.dmg * parts.reduce((n, key) => n + multiplier[key], 0),
        w,
        w === 5 ? [] : parts,
      )
  }
  blast(o: Player, w: number, point: V, direct?: Player) {
    this.fx('blast', o, { p: point, w })
    for (const t of this.s.players) {
      const x = sub(up(t.p, 1), point),
        r = Math.hypot(...x),
        max = w === 3 ? 5 : 6
      if (r < max && (t === direct || this.phys.ray(point, unit(x), r) >= r - 0.04))
        this.hurt(o, t, guns[w].dmg * (1 - Math.max(0, r - 1) / max), w, [], point)
    }
  }
  reload(p: Player) {
    const c = p.slots[p.slot]
    if (!p.reload && c.n < guns[c.id].cap && c.reserve) {
      p.reload = guns[c.id].reload
      this.fx('load', p)
    }
  }
  collect(p: Player, u: Input) {
    pickups.forEach(({ p: a, w }, i) => {
      if (this.s.drops[i] || dist(a, p.p) > 1.68) return
      if (w >= 8 && w <= 10 && u.manualSupply && !u.use) return
      if (w === 8) {
        if (p.hp === 100) return
        this.heal(p, 50)
      } else if (w === 9) {
        if (p.slots.every((c) => c.reserve >= guns[c.id].cap * 3)) return
        for (const c of p.slots) c.reserve = guns[c.id].cap * 3
      } else if (w === 10) {
        if (p.cooldown || p.fuel >= rules.fuel) return
        p.fuel = rules.fuel
      } else if (w === 11) {
        p.v[1] = 18
        p.ground = false
      } else if (w === 6) {
        if (p.shield >= 60) return
        p.shield = 80
      } else {
        if ((!u.use && !u.takeWeapon) || p.slots.some((c) => c.id === w)) return
        p.slot = 1
        p.slots[1] = clip(w)
        p.reload = 0
      }
      this.s.drops[i] = w === 11 ? 2 : 14
      this.fx('pickup', p, { p: a, w })
    })
  }
  step(inputs: Map<string, Input>) {
    const s = this.s
    if (s.left <= 0) return
    s.tick++
    s.left = Math.max(0, Math.round(s.left / dt) - 1) * dt
    s.drops = s.drops.map((x) => Math.max(0, x - dt))
    const assigned = new Map<string, number>()
    for (const p of s.players) {
      const u = this.bots.get(p.id)?.drive(p, s.players, this.phys, s.drops, s.tick * dt, assigned) ??
        inputs.get(p.id) ?? { ...empty(), yaw: p.yaw, pitch: p.pitch }
      p.ack = Math.max(p.ack, u.seq)
      if (p.dead) {
        if (p.deathTick === s.tick) continue
        p.dead = Math.max(0, Math.round(p.dead / dt) - 1) * dt
        if (!p.dead) {
          this.spawn(p)
          this.fx('spawn', p)
        }
        continue
      }
      const bot = this.bots.get(p.id)
      if (bot && bot.target) assigned.set(bot.target, (assigned.get(bot.target) ?? 0) + 1)
      // Carry fractional tick debt only into an immediately following shot.
      const residual = p.cool > 0 && p.cool <= dt + 1e-8 ? p.cool - dt : 0
      for (const k of ['protected', 'actionTime', 'cool'] as const) p[k] = p[k] <= dt + 1e-8 ? 0 : p[k] - dt
      if (u.slot >= 0 && p.slot !== u.slot) {
        p.slot = u.slot
        p.reload = 0
        p.cool = Math.max(0.16, p.cool)
      }
      const grounded = p.ground,
        fly = p.flying
      this.phys.move(p, u)
      if (!grounded && p.ground) this.fx('land', p)
      if (p.flying && !fly) this.fx('ignite', p)
      p.blocking = p.shield > 0 && u.aim && !u.fire && !u.melee
      this.collect(p, u)
      if (u.reload) this.reload(p)
      if (u.melee || (u.fire && !u.reload && p.slots[p.slot].n)) p.reload = 0
      if (p.reload) {
        p.reload = Math.max(0, Math.round(p.reload / dt) - 1) * dt
        if (!p.reload) {
          const c = p.slots[p.slot],
            n = Math.min(guns[c.id].cap - c.n, c.reserve)
          c.n += n
          c.reserve -= n
        }
      }
      if (!p.cool && !p.reload && (u.fire || u.melee)) {
        this.shoot(p, u)
        if (p.cool) p.cool += residual
      }
    }
    s.orbs = s.orbs.filter((b) => {
      const o = s.players.find((p) => p.id === b.id)
      if (!o || o.dead) {
        this.pool.push(b)
        return false
      }
      const step = Math.hypot(...b.v) * dt,
        hit = trace(this.phys, s.players, o, b.p, unit(b.v), step, 0.55)
      b.p = hit.end
      if (b.w === 3) b.v[1] -= 5 * dt
      b.left -= dt
      if (hit.l === step && b.left > 0 && !hit.victim) return true
      if (!hit.victim && hit.l < step) b.p = add(b.p, unit(b.v), -0.025)
      this.blast(o, b.w, b.p, hit.victim)
      this.pool.push(b)
      return false
    })
    if (this.recover)
      for (const p of s.players) {
        const elapsed = s.tick - p.hurtTick - Math.round(rules.recoveryDelay / dt)
        if (
          !p.dead &&
          p.hp < rules.hp &&
          elapsed > 0 &&
          elapsed % Math.round(1 / (rules.recoveryRate * dt)) === 0
        )
          this.heal(p, 1)
      }
  }
  heal(p: Player, n: number) {
    n = Math.min(rules.hp - p.hp, n)
    p.hp += n
    this.fx('heal', p, { amount: n })
  }
  drain() {
    return this.events.splice(0)
  }
}

export function trace(
  phys: Physics,
  players: Player[],
  p: Player,
  a: V,
  d: V,
  length: number,
  radius = 0.42,
) {
  let l = phys.ray(a, d, length),
    victim: Player | undefined,
    part: Region = 'torso'
  for (const t of players) {
    if (p === t || same(p, t) || t.dead) continue
    const delta = sub(up(t.p, 1), a),
      along = dot(delta, d)
    if (along < -2 || along > l + 2 || dot(delta, delta) - along * along > 4) continue
    for (const ball of regions(t)) {
      const q = sub(ball.c, a),
        k = dot(q, d),
        r = ball.r + Math.max(0, radius - 0.42)
      const b = r * r - dot(q, q) + k * k
      if (b < 0 || k + Math.sqrt(b) < 0) continue
      const at = Math.max(0.00001, k - Math.sqrt(b))
      if (at >= l) continue
      l = at
      victim = t
      part = ball.part
    }
  }
  return { victim, part, end: add(a, d, l), l }
}
