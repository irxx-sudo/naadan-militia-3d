import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { physics } from '../shared/physics'
import { Game, ranked, result } from '../shared/sim'
import { clip, empty, rules, guns, pickups } from '../shared/config'
import { Bot } from '../shared/bots'
import { AimAssistController } from '../client/assist'
const phys = await physics(readFileSync('public/models/map_colliders.glb'))
after(() => phys.free())
function duel() {
  const g = new Game(phys),
    a = g.add('a', 'A', 0),
    b = g.add('b', 'B', 1)
  a.p = [4, 0, 13]
  b.p = [4.32, 0, 10.7]
  a.protected = b.protected = 0
  return { g, a, b }
}
test('sustained close-range damage, one damage event per trigger and victim', () => {
  for (const w of [0, 1, 2, 3, 4, 5, 7]) {
    const { a, b, g } = duel()
    a.focus = 1
    if (w === 5) b.p = [4, 0, 11.5]
    else a.slots[0] = clip(w)
    const input = new Map([[a.id, { ...empty(), fire: w !== 5, melee: w === 5, aim: w !== 5, pitch: -0.21 }]])
    let shots = 0,
      hits = 0
    while (!b.dead && g.s.tick < 160) {
      g.step(input)
      const events = g.drain()
      shots += events.filter((e) => e.kind === 'fire').length
      const damage = events.filter((e) => e.kind === 'hit')
      hits += damage.length
      assert(damage.length <= 1 && hits <= shots)
      if (hits === 1) assert(b.hp > 0)
    }
    const seconds = (g.s.tick - 1) * rules.dt
    console.log(guns[w].name, seconds.toFixed(2) + 's', shots, 'shots', hits, 'hits')
    assert.equal(a.kills, 1)
    assert(seconds >= (w === 2 ? 0.66 : w < 2 ? 0.69 : 0.8) && seconds <= (w < 2 ? 2 : 4))
  }
})
test('spawn guard, recovery delay, damage reset, opt out and posthumous blasts', () => {
  const { g, a, b } = duel()
  const ticks = (n: number) => {
    while (n--) g.step(new Map())
  }
  b.protected = rules.protect
  g.hurt(a, b, 50)
  assert.equal(b.hp, 100)
  ticks(74)
  assert(b.protected)
  ticks(1)
  assert(!b.protected)
  g.hurt(a, b, 25)
  ticks(180)
  assert.equal(b.hp, 75)
  ticks(30)
  assert.equal(b.hp, 80)
  g.hurt(a, b, 10)
  ticks(179)
  assert.equal(b.hp, 70)
  g.recover = false
  ticks(180)
  assert.equal(b.hp, 70)
  a.protected = rules.protect
  a.slots[0] = clip(3)
  g.shoot(a, empty())
  assert(!a.protected)
  assert(g.s.orbs.length)
  g.hurt(b, a, 100)
  g.hurt(a, b, 100)
  ticks(10)
  assert.equal(b.hp, 70)
  assert(!g.s.orbs.length)
  ticks(140)
  assert(a.protected && a.hp === 100)
})
test('bot reaction, burst duty, new spawn allocation and cover on each tier', () => {
  for (const level of [0, 1, 2]) {
    const { g, a, b } = duel()
    const bot = new Bot(level)
    const drive = (i: number, taken = false) =>
      bot.drive(a, [a, b], phys, g.s.drops, i / 30, new Map([[b.id, Number(taken)]]))
    for (let i = 0; i < 50; i++) assert(!drive(i, true).fire)
    const shots = []
    for (let i = 50; i < 350; i++) if (drive(i).fire) shots.push(i)
    const delay = (shots[0] - 50) / 30,
      duty = shots.length / 300
    console.log(
      ['Easy', 'Normal', 'Hard'][level],
      delay.toFixed(2) + 's reaction',
      Math.round(duty * 100) + '% trigger held',
    )
    assert(delay >= [1, 0.55, 0.28][level] && delay < [1.5, 0.95, 0.55][level])
    assert(duty > [0.18, 0.4, 0.6][level] && duty < [0.46, 0.71, 0.95][level])
    a.p = [35, 0, 30]
    b.p = [41, 0, 30]
    for (let i = 350; i < 500; i++) assert(!drive(i).fire)
  }
})
test('aim support is bounded, manual, visibility and team gated on ground and in flight', () => {
  const { a, b } = duel(),
    assist = new AimAssistController()
  a.focus = 1
  b.p = [4.43, 0, 9]
  const u = { ...empty(), aim: true, pitch: -0.124 }
  const step = () => assist.update(a, [a, b], phys, u)
  step()
  assert.equal(u.yaw, 0)
  assert.equal(assist.target, b.id)
  assert(assist.sensitivity(0.002, 0) < 1)
  step()
  assert(u.yaw > 0 && u.yaw < 0.002)
  const start = u.yaw
  assert.equal(assist.sensitivity(-0.002, 0), 1)
  step()
  assert(!assist.target && u.yaw === start)
  u.fly = true
  for (let i = 0; i < 4; i++) {
    step()
    assert.equal(u.yaw, start)
  }
  step()
  assert(u.yaw > start)
  assert(!u.fire)
  b.protected = 1
  step()
  assert(!assist.target)
  b.protected = 0
  b.dead = 1
  step()
  assert(!assist.target)
  b.dead = 0
  b.team = a.team = 1
  step()
  assert(!assist.target)
  b.team = 2
  u.yaw = 0.5
  step()
  assert(!assist.target)
  a.p = [35, 0, 30]
  b.p = [41, 0, 30.32]
  u.yaw = Math.PI / 2
  u.pitch = -0.083
  step()
  assert(!assist.target)
})
import { trace } from '../shared/sim'
import { regions } from '../shared/regions'
test('Four rigs expose head, torso, legs and arms in movement, focus and flight', () => {
  for (const skin of [0, 1, 2, 3]) {
    const { g, a, b } = duel()
    b.skin = skin
    for (const [x, y, z, focus] of [
      [0, 0, 0, 0],
      [0, 0, 7, 1],
      [0, 5, 0, 0],
      [5, 7, 0, 1],
    ]) {
      b.v = [x, y, z]
      b.focus = focus
      b.flying = !!x
      b.phase = 0.34
      for (const part of ['head', 'torso', 'leg', 'arm']) {
        // An arm may occlude the torso head-on. Check exposure from outside the rig.
        const exposed = regions(b)
          .filter((o) => o.part === part)
          .some(({ c }) =>
            [0, Math.PI / 2, Math.PI, -Math.PI / 2].some((angle) => {
              const x = Math.sin(angle),
                z = Math.cos(angle)
              const hit = trace(phys, g.s.players, a, [c[0] + x, c[1], c[2] + z], [-x, 0, -z], 2)
              return hit.victim === b && hit.part === part
            }),
          )
        assert(exposed, skin + ' ' + part)
      }
    }
  }
})
test('jet exhaustion requires release, cooldown and sufficient fuel', () => {
  const { a } = duel()
  a.ground = true
  a.fuel = 0.4
  phys.move(a, { ...empty(), fly: true })
  assert(a.depleted && a.cooldown === 8)
  for (let i = 0; i < 45; i++) phys.move(a, empty())
  assert(a.depleted)
  for (let i = 0; i < 195; i++) phys.move(a, empty())
  assert(!a.depleted && a.fuel >= 20)
  phys.move(a, { ...empty(), fly: true })
  assert(a.flying)
})
test('manual supplies stay manual with automatic weapon pickup enabled', () => {
  const { g, a } = duel()
  const item = pickups.find((o) => o.w === 8)!
  a.hp = 12
  a.p = [...item.p]
  const u = { ...empty(), takeWeapon: true, manualSupply: true }
  g.collect(a, u)
  assert.equal(a.hp, 12)
  g.collect(a, { ...u, use: true })
  assert.equal(a.hp, 62)
})
test('confirmed hit regions, final damage cap, ranking and death time', () => {
  const { g, a, b } = duel()
  g.hurt(a, b, 48, 0, ['head'])
  g.hurt(a, b, 90, 2, Array(8).fill('head'))
  const hits = g.drain().filter((e) => e.kind === 'hit')
  assert.deepEqual(
    hits.map((e) => [e.amount, e.hp, e.parts?.length]),
    [
      [48, 52, 1],
      [52, 0, 8],
    ],
  )
  assert.equal(b.killer, a.name)
  assert.equal(b.fatalWeapon, 2)
  assert.equal(b.dead, 5)
  b.kills = a.kills
  assert.equal(ranked(g.s)[0], a)
  assert.equal(result(g.s, a.id), 'Victory')
  a.deaths = b.deaths
  assert.equal(result(g.s, a.id), 'Draw')
})

test('automatic fire carries sub-tick timing and release stops immediately', () => {
  for (const [id, count] of [
    [0, 10],
    [1, 13],
  ]) {
    const { g, a } = duel()
    a.slots[0] = clip(id)
    for (let n = 0; n < 60; n++) g.step(new Map([[a.id, { ...empty(), fire: true, yaw: Math.PI }]]))
    assert.equal(g.drain().filter((e) => e.kind === 'fire').length, 2 * count)
    for (let n = 0; n < 15; n++) g.step(new Map())
    assert.equal(a.slots[0].n, guns[id].cap - 2 * count)
  }
})
test('full flight plus held input across recharge never relaunches', () => {
  const { a } = duel(),
    held = { ...empty(), fly: true }
  for (let i = 0; i < 120; i++) phys.move(a, held)
  assert.equal(a.cooldown, 8)
  assert.equal(a.flying, false)
  for (let i = 0; i < 255; i++) phys.move(a, held)
  assert(a.ground && a.depleted && !a.flying)
  phys.move(a, empty())
  phys.move(a, held)
  assert(a.flying)
})
