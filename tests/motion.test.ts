import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { physics } from '../shared/physics'
import { player, empty, dist, rules } from '../shared/config'
import routes from './routes.json'
const phys = await physics(readFileSync('public/models/map_colliders.glb'))
after(() => phys.free())
function init(pos = [4, 0.02, 13]) {
  const p = player('p', 'runner', 0)
  p.p = pos.slice()
  for (let i = 0; i < 8; i++) phys.move(p, empty())
  return p
}
test('blocked velocity, thrust braking and empty lockout', () => {
  const p = init([-4, 0.02, 11])
  for (let i = 0; i < 60; i++) phys.move(p, { ...empty(), z: 1 })
  const wall = Math.abs(p.v[2])
  const a = init([4, 10, 13])
  a.v[1] = -14
  phys.move(a, { ...empty(), fly: true })
  const brake = a.v[1]
  a.fuel = 0
  let relit = false
  for (let i = 0; i < 100; i++) {
    phys.move(a, { ...empty(), fly: true })
    relit ||= a.flying
  }
  assert(wall < 0.05 && brake < -11 && !relit, JSON.stringify({ wall, brake, relit }))
})
test('map traversal on game controller', () => {
  let failures: string[] = []
  for (const { from, to, type } of routes) {
    const p = init(from),
      yaw = Math.atan2(to[0] - from[0], from[2] - to[2])
    let nearest = 100
    for (let i = 0; i < 160; i++) {
      phys.move(p, { ...empty(), yaw, z: 1 })
      nearest = Math.min(nearest, dist(p.p, to))
      if (nearest < 0.4) break
    }
    if (nearest >= 0.4) failures.push(type + ' ' + from.join(',') + ' missed by ' + nearest.toFixed(2))
  }
  assert.deepEqual(failures, [])
})
import { Game, trace } from '../shared/sim'
import { sight, barrel } from '../shared/aim'
import { clip, add, forward, sub, unit, up } from '../shared/config'
import { Playback } from '../client/playback'
test('camera-relative axes, diagonal cap, rapid reversal, and stop on release', () => {
  for (const yaw of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    for (const [x, z] of [
      [1, 0],
      [0, 1],
      [0, -1],
      [-1, 0],
      [1, 1],
      [-1, -1],
    ]) {
      const p = init([4, 0.02, 18]),
        expected = unit(
          add(
            forward(yaw).map((a) => a * z),
            forward(yaw + Math.PI / 2),
            x,
          ),
        )
      for (let i = 0; i < 5; i++) phys.move(p, { ...empty(), yaw, x, z })
      assert(
        dist(
          p.v,
          expected.map((a) => a * rules.run),
        ) < 0.03,
        JSON.stringify({ yaw, x, z, v: p.v }),
      )
      for (let i = 0; i < 7; i++) phys.move(p, { ...empty(), yaw, x: -x, z: -z })
      assert(
        dist(
          p.v,
          expected.map((a) => -a * rules.run),
        ) < 0.03,
        JSON.stringify({ yaw, x, z, v: p.v, p: p.p }),
      )
      for (let i = 0; i < 4; i++) phys.move(p, empty())
      const stop = p.p
      for (let i = 0; i < 30; i++) phys.move(p, empty())
      assert(dist(stop, p.p) < 0.003)
    }
  }
})
test('identical fixed simulation at 20/30/60/90/120/144 rendered frames per second', () => {
  const results = []
  for (const fps of [20, 30, 60, 90, 120, 144]) {
    const p = init(),
      playback = new Playback(),
      state = new Game(phys).s
    state.players.push(p)
    let acc = 0,
      tick = 0
    for (let i = 0; i < fps * 4; i++) {
      acc += 1 / fps
      while (acc + 1e-10 >= rules.dt) {
        acc -= rules.dt
        playback.before(state)
        phys.move(p, {
          ...empty(),
          z: tick < 18 ? 0.45 : 0,
          x: tick >= 22 && tick < 44 ? 1 : 0,
          jump: tick === 5,
          fly: tick >= 20 && tick < 38,
        })
        tick++
      }
      const rendered = playback.sample(state, p.id, 1 / fps, acc / rules.dt)
      assert(dist(rendered.players[0].p, p.p) < 0.81)
    }
    assert(tick === 120 && p.ground)
    results.push([...p.p, p.fuel])
  }
  for (const v of results) assert.deepEqual(v, results[0])
})
test('bus, autorickshaw, sloped roof landing and camera volume clearance', () => {
  for (const [x, y, z] of [
    [38, 3.46, 30],
    [-16.6, 1.94, 11.8],
    [-51.7, 7.53, 10],
  ]) {
    const p = init([x, y + 2, z])
    for (let i = 0; i < 40; i++) phys.move(p, empty())
    assert(p.ground && Math.abs(p.p[1] - y) < 0.18, JSON.stringify(p.p))
    if (z === 10) {
      const start = p.p
      for (let i = 0; i < 6; i++) phys.move(p, { ...empty(), z: 1 })
      assert(p.p[2] < start[2] - 0.6 && p.p[1] > start[1] + 0.25)
    }
  }
  const a = [35, 1.5, 30],
    d = [1, 0, 0]
  assert(phys.sweep(a, d, 4) < phys.ray(a, d, 4) - 0.13)
})
test('sight and muzzle converge for each ranged weapon on each hero, including elevated shots', () => {
  for (const skin of [0, 1, 2, 3])
    for (const w of [0, 1, 2, 3, 4, 7])
      for (const pitch of [-0.7, 0, 0.6]) {
        const p = init([4, 13, 13])
        p.skin = skin
        p.pitch = pitch
        p.yaw = 0.7
        const { pivot, d } = sight(phys, p),
          target = add(pivot, d, 12)
        const b = barrel(p, w, target)
        assert(dist(b.d, unit(sub(target, b.tip))) < 1e-6)
      }
})
test('muzzle against bus and wall cannot shoot through cover', () => {
  for (const w of [0, 1, 2, 3, 4, 5, 7]) {
    const g = new Game(phys),
      p = g.add('1', 'A', 0),
      q = g.add('2', 'B', 2)
    p.p = [36.27, 0, 30]
    q.p = [39.8, 0, 30]
    p.yaw = Math.PI / 2
    q.protected = 0
    p.slots[0] = clip(w === 5 ? 0 : w)
    g.shoot(p, { ...empty(), yaw: p.yaw, melee: w === 5 })
    assert.equal(q.hp, 100)
    assert.equal(g.s.orbs.length, 0, String(w))
    const fx = g.events[0]
    assert(fx.to && fx.to[0] < 36.7)
  }
})
test('reload cancellation by fire and weapon swap', () => {
  const g = new Game(phys),
    p = g.add('1', 'A', 0)
  p.slots[0].n = 10
  g.reload(p)
  assert(p.reload)
  g.step(new Map([[p.id, { ...empty(), fire: true }]]))
  assert.equal(p.reload, 0)
  assert.equal(p.slots[0].n, 9)
  g.reload(p)
  g.step(new Map([[p.id, { ...empty(), slot: 1 }]]))
  assert.equal(p.reload, 0)
  assert.equal(p.slot, 1)
})
