import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Game, result } from '../shared/sim'
import { clip, empty, guns, pickups, rules, spawns, validate } from '../shared/config'
import { physics } from '../shared/physics'
const world = await physics(readFileSync('public/models/map_colliders.glb'))
after(() => world.free())
const game = () => new Game(world)
const tick = (g: Game, n = 1) => {
  for (let i = 0; i < n; i++) g.step(new Map())
}
test('all spawns support a capsule, jump, land and stop at solid walls', () => {
  for (const pos of spawns) {
    const g = game(),
      a = g.add('a', 'Test', 0)
    a.p = [...pos]
    tick(g, 12)
    assert(a.ground && Math.abs(a.p[1]) < 0.1)
    world.move(a, { ...empty(), jump: true })
    assert(a.p[1] > 0.1)
    tick(g, 45)
    assert(a.ground)
  }
  const g = game(),
    a = g.add('a', 'Test', 0)
  a.p = [-4, 0.02, 11]
  for (let i = 0; i < 100; i++) world.move(a, { ...empty(), z: 1 })
  assert(a.p[2] > 0 && a.p[2] < 10, 'Tea house should block forward movement')
  a.p = [-40, -0.81, 2]
  tick(g, 10)
  assert(a.ground && a.p[1] < -0.3)
})
test('limited jet, altitude, bounds and delayed recharge', () => {
  const g = game(),
    p = g.add('a', 'Test', 1)
  p.p = [4, 0.02, 12]
  for (let i = 0; i < 120; i++) {
    world.move(p, { ...empty(), fly: true })
    assert(p.p[1] <= rules.ceiling)
  }
  assert(p.fuel < 0.001 && !p.flying && p.p[1] > 15)
  for (let i = 0; i < 100 && !p.ground; i++) tick(g)
  assert(p.ground && p.fuel < 1)
  tick(g, 65)
  assert(p.fuel > 30)
  p.p = [58, 12, 0]
  for (let i = 0; i < 30; i++) world.move(p, { ...empty(), x: 1, fly: true })
  assert(p.p[0] <= 59)
})
test('weapon, ammo, health, fuel, shield and pad pickups are single-use with cooldowns', () => {
  for (const w of [1, 2, 3, 4, 6, 7, 8, 9, 10, 11]) {
    const g = game(),
      p = g.add('a', 'A', 0),
      q = g.add('b', 'B', 1)
    const i = pickups.findIndex((o) => o.w === w)
    assert(i >= 0)
    p.p = q.p = [...pickups[i].p]
    p.hp = q.hp = 20
    p.fuel = q.fuel = 25
    p.slots[0].reserve = q.slots[0].reserve = 0
    p.slots[1] = clip(0)
    const u = { ...empty(), use: true }
    g.collect(p, u)
    g.collect(q, u)
    assert.equal(g.drain().filter((e) => e.kind === 'pickup').length, 1)
    assert(g.s.drops[i] > 0)
    if (w === 8) assert.equal(p.hp, 70)
    else if (w === 9) assert.equal(p.slots[0].reserve, 90)
    else if (w === 10) assert.equal(p.fuel, 100)
    else if (w === 11) assert(p.v[1] > 10)
    else if (w === 6) assert(p.shield > 0)
    else assert.equal(p.slots[p.slot].id, w)
    assert.equal(q.hp, 20)
    g.s.players = []
    tick(g, 425)
    assert.equal(g.s.drops[i], 0)
  }
})
test('hits, melee, spread, both projectiles and reload', () => {
  for (const w of [0, 1, 2, 3, 4, 5, 7]) {
    const g = game(),
      a = g.add('a', 'A', 0),
      b = g.add('b', 'B', 1)
    a.p = [4, 0.02, 13]
    b.p = [4, 0.02, w === 5 ? 11.4 : 10.5]
    a.protected = b.protected = 0
    a.slots[0] = clip(w === 5 ? 0 : w)
    a.focus = 1
    b.p[0] = 4.32
    g.shoot(a, { ...empty(), pitch: -0.2, aim: true, melee: w === 5 })
    tick(g, 10)
    assert(b.hp < 100, guns[w].name)
    if (w !== 5) {
      assert.equal(a.slots[0].n, guns[w].cap - 1)
      g.reload(a)
      tick(g, 85)
      assert.equal(a.slots[0].n, guns[w].cap)
      assert.equal(a.slots[0].reserve, guns[w].cap * 3 - 1)
    }
  }
})
test('friendly fire, protection, damage reduction, team scoring and respawn', () => {
  const g = new Game(world, true),
    a = g.add('a', 'A', 0),
    b = g.add('b', 'B', 1),
    c = g.add('c', 'C', 2)
  c.protected = 0
  g.hurt(a, c, 100)
  g.hurt(a, b, 100)
  assert.equal(c.hp + b.hp, 200)
  b.protected = 0
  b.shield = 80
  b.p = [4, 0, 10]
  a.p = [4, 0, 8]
  b.yaw = 0
  b.blocking = true
  g.hurt(a, b, 50)
  assert.equal(b.hp, 75)
  a.p = [4, 0, 12]
  g.hurt(a, b, 20)
  assert.equal(b.hp, 55)
  b.blocking = false
  g.hurt(a, b, 100)
  assert.equal(a.kills, 1)
  assert.equal(b.deaths, 1)
  assert.deepEqual(g.s.teams, [1, 0])
  assert.equal(result(g.s, c.id), 'Victory')
  tick(g, 150)
  assert.equal(b.hp, 100)
  assert(b.protected > 0)
})
test('reject out-of-range inputs and ignore client state declarations', () => {
  assert.equal(validate({ ...empty(), x: 900 }), null)
  assert.equal(validate({ ...empty(), pitch: NaN }), null)
  assert.deepEqual(validate({ ...empty(), hp: 999, p: [100, 0, 0] }), empty())
})
test('seven bots finish a five-minute match with one player', () => {
  const g = game()
  g.add('a', 'Player', 0)
  g.fill(7)
  assert.throws(() => g.add('n', 'Extra', 0))
  const seen = new Set<string>()
  for (let i = 0; i < 9000; i++) {
    tick(g)
    g.drain().forEach((e) => seen.add(e.kind))
  }
  assert.equal(g.s.left, 0)
  assert(g.s.players.some((p) => p.bot && p.kills))
  for (const kind of ['ignite', 'fire', 'hit', 'kill', 'spawn', 'pickup', 'load'])
    assert(seen.has(kind), kind)
  const score = g.s.players.reduce((n, p) => n + p.kills, 0)
  assert.equal(
    score,
    g.s.players.reduce((n, p) => n + p.deaths, 0),
  )
  tick(g)
  assert.equal(g.s.tick, 9000)
})
