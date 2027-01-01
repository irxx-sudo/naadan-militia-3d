import { Player, V, empty, nav, up, dist, sub, unit, clamp, pickups, guns, rules, ai } from './config'
import type { Physics } from './physics'
const nodes = nav.waypoints.map((x) => x.position),
  links = nodes.map(() => [] as number[])
for (const e of nav.connections) {
  links[e.from].push(e.to)
  links[e.to].push(e.from)
}
function closest(p: V) {
  let best = 0,
    cost = Infinity
  for (let i = 0; i < nodes.length; i++) {
    let d = dist(p, nodes[i])
    if (d < cost && links[i].length) {
      cost = d
      best = i
    }
  }
  return best
}
function route(p: V, t: V) {
  let a = closest(p),
    b = closest(t),
    prev = new Int32Array(nodes.length).fill(-1),
    queue = [a]
  prev[a] = a
  for (let i = 0; i < queue.length && prev[b] === -1; i++) {
    const k = queue[i]
    for (const j of links[k])
      if (prev[j] === -1) {
        prev[j] = k
        queue.push(j)
      }
  }
  let path: V[] = []
  if (prev[b] !== -1)
    while (b !== a) {
      path.push(nodes[b])
      b = prev[b]
    }
  return path.reverse()
}
export class Bot {
  time = 0
  stuck = 0
  last: V = []
  cmd = empty()
  path: V[] = []
  target = ''
  wait = 0
  seen = false
  repath = 0
  flyUntil = 0
  nextJump = 0
  coverUntil = 0
  cover: V = []
  memory: V = []
  roam: V = []
  constructor(public difficulty: number) {}
  drive(
    self: Player,
    people: Player[],
    phys: Physics,
    drops: number[],
    now: number,
    assigned = new Map<string, number>(),
  ) {
    if (self.dead) {
      this.seen = false
      this.target = ''
      this.path = []
      this.flyUntil = now
      this.nextJump = now + 2
      this.coverUntil = 0
      this.last = []
      this.stuck = 0
      this.memory = []
      this.roam = []
      return (this.cmd = empty())
    }
    const available = (o: Player) =>
      !o.dead && !o.protected && (now - o.born * rules.dt > 6 || !assigned.get(o.id))
    if (now < this.time) {
      const target = people.find((o) => o.id === this.target)
      if (
        !target ||
        !available(target) ||
        phys.ray(up(self.p), unit(sub(up(target.p), up(self.p))), dist(target.p, self.p)) <
          dist(target.p, self.p) - 0.05
      ) {
        this.cmd.fire = this.cmd.melee = this.seen = false
      }
      return this.cmd
    }
    let d = this.difficulty
    this.time = now + [0.31, 0.21, 0.14][d]
    const u = (this.cmd = empty()),
      a = self.p,
      eye = up(a),
      los = (q: V) => phys.ray(eye, unit(sub(q, eye)), dist(q, eye)) >= dist(q, eye) - 0.02
    const candidates = people
      .filter((p) => p !== self && !p.dead && (!self.team || self.team !== p.team))
      .sort((x, y) => dist(x.p, a) - dist(y.p, a))
    const visible = candidates.find((p) => available(p) && dist(a, p.p) < 63 && los(up(p.p, 1)))
    if (!candidates.length) return u
    if (visible) this.memory = [...visible.p]
    if (!visible && this.memory.length && dist(this.memory, a) < 2) this.memory = []
    if (!this.roam.length || dist(a, this.roam) < 2 || this.stuck > 4) {
      const road = nodes.filter((p, i) => p[1] < 1 && links[i].length && dist(a, p) > 6 && dist(a, p) < 36)
      this.roam = road[Math.floor(Math.random() * road.length)] || nodes[0]
    }
    let goal = visible?.p || (this.memory.length ? this.memory : this.roam),
      r = dist(a, goal)
    const stock = self.slots[self.slot],
      gun = guns[stock.id]
    if (!stock.n) {
      u.reload = true
      if (!stock.reserve) u.slot = 1 - self.slot
    }
    const need = pickups
      .map((o, i) => ({ o, i }))
      .filter(({ i }) => !drops[i])
      .sort((x, y) => dist(x.o.p, a) - dist(y.o.p, a))
      .map(({ o }) => o)
      .find(
        (o, i) =>
          dist(o.p, a) < (visible ? 8 : 16) &&
          ((o.w === 8 && self.hp < 60) ||
            (o.w === 9 && stock.reserve < 30) ||
            (o.w === 10 && self.fuel < 36) ||
            (o.w === 6 && !self.shield)),
      )
    if (
      visible &&
      now > this.coverUntil + 1 &&
      (self.reload || self.hp < 45 || (now - self.hurtTick * rules.dt < 0.6 && self.hp < 95))
    ) {
      const threat = up(visible.p)
      const cover = nodes.filter(
        (v) =>
          dist(a, v) < 10 &&
          dist(a, v) > 2 &&
          Math.abs(v[1] - a[1]) < 1 &&
          los(up(v)) &&
          phys.ray(threat, unit(sub(up(v), threat)), dist(up(v), threat)) < dist(up(v), threat) - 0.3,
      )
      this.cover = cover.sort((l, r) => dist(l, a) - dist(r, a))[0] || []
      this.coverUntil = now + 1.65
    }
    const hiding = this.cover.length && now < this.coverUntil
    if (hiding) goal = this.cover
    if (need) goal = need.p
    if (this.stuck >= 4) {
      this.path = []
      this.repath = 0
    }
    let dest = goal
    if ((!visible || need || hiding) && !los(up(goal))) {
      if (now >= this.repath || (visible && visible.id !== this.target)) {
        this.path = route(a, goal)
        this.repath = now + 1.5
      }
      while (this.path.length && dist(this.path[0], a) < 1.45) this.path.shift()
      dest = this.path[0] || goal
    }
    if (visible && (visible.id !== this.target || !this.seen)) {
      this.target = visible.id
      this.wait = now + [1.05, 0.58, 0.3][d] * ai.reaction
    }
    if(!visible)this.target=''
    this.seen = !!visible
    const t = visible?sub(up(visible.p,.98),eye):[0,0,0],
      noise = [0.18, 0.095, 0.052][d] / ai.accuracy
    const dir = sub(dest, a),
      yaw = Math.atan2(dir[0], -dir[2])
    u.yaw = visible ? Math.atan2(t[0], -t[2]) + (Math.random() - 0.5) * noise : yaw
    u.pitch = visible
      ? clamp(Math.atan2(t[1], Math.hypot(t[0], t[2])) + (Math.random() - 0.5) * noise, -1.35, 1.35)
      : 0
    u.z = Math.cos(yaw - u.yaw)
    u.x = Math.sin(yaw - u.yaw)
    if (visible) {
      const burst = [0.48, 0.77, 1.12][d],
        rest = [0.86, 0.51, 0.3][d]
      const engage = now >= this.wait && (now - this.wait) % (burst + rest) < burst
      u.fire = engage && r < gun.range && !!stock.n && !self.reload
      u.melee = engage && r < 2.2
      if (!hiding && !need && r < 17) {
        u.z = r < 6 || self.hp < 30 ? -0.62 : 0.16
        u.x = 0.65 * Math.sin(now * 2 + a[0] * 0.03)
      }
      u.aim = r > 16 || self.hp < 30
    }
    if (this.last.length && dist(a, this.last) < 0.28) this.stuck++
    else this.stuck = 0
    this.last = a
    const obstacle = this.stuck >= 4 && Math.hypot(u.x, u.z) > 0.4 && Math.hypot(self.v[0], self.v[2]) < 1
    const escape = visible && self.hp < 40 && r < 12 && !hiding
    if (
      ai.flight &&
      self.ground &&
      !self.cooldown &&
      self.fuel > rules.fuel * 0.32 &&
      now > this.flyUntil + 8 / ai.flight &&
      ((obstacle && this.stuck>=7) || (dir[1] > 1.6 && r < 11) || escape)
    )
      this.flyUntil = now + (escape ? 0.38 : 0.55)
    u.fly = now < this.flyUntil && self.fuel > 1 && a[1] < 12
    u.jump =
      !!ai.jump &&
      !u.fly &&
      self.ground &&
      now > this.nextJump &&
      (obstacle || (dir[1] > 0.45 && dir[1] < 1.25))
    if (u.jump) this.nextJump = now + 5 / ai.jump
    if (this.stuck >= 3) u.x = Math.sin(now * 2) > 0 ? 1 : -1
    if (!stock.n && !stock.reserve && !self.slots[1 - self.slot].n) u.fire = false
    u.use = !visible
    return u
  }
}
