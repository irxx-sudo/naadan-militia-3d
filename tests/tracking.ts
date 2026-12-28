// Repeatable server-side balance sample. A scripted player sweeps their sight
// past a stationary target at 8 m. Includes misses, reloads and standard spread.
import { readFileSync } from 'node:fs'
import { physics } from '../shared/physics'
import { Game } from '../shared/sim'
import { empty, clip, guns, rules } from '../shared/config'
import assert from 'node:assert/strict'
const world = await physics(readFileSync('public/models/map_colliders.glb'))
const random = Math.random
let seed = 4567
Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
try {
  for (const sweep of [0.01, 0.02, 0.048])
    for (const [w, capacity] of [
      [0, guns[0].cap],
      [1, 40],
      [1, guns[1].cap],
    ]) {
      const times: number[] = []
      let shots = 0,
        hits = 0
      for (let i = 0; i < 40; i++) {
        seed = 4567 + i
        const g = new Game(world),
          a = g.add('a', 'A', i % 4),
          b = g.add('b', 'B', 1)
        a.p = [4, 0, 18]
        b.p = [4.32, 0, 10]
        a.protected = b.protected = 0
        a.slots[0] = { ...clip(w), n: capacity }
        const u = { ...empty(), aim: true, fire: true, pitch: -0.075 }
        const input = new Map([[a.id, u]])
        while (!b.dead && g.s.tick < 300) {
          u.yaw = sweep * Math.sin(g.s.tick * 0.099 + i)
          g.step(input)
          for (const e of g.drain()) {
            if (e.kind === 'fire') shots++
            if (e.kind === 'hit') hits++
          }
        }
        assert(b.dead)
        times.push((g.s.tick - 1) * rules.dt)
      }
      times.sort((a, b) => a - b)
      console.log(
        guns[w].name,
        capacity,
        'rounds',
        sweep,
        'rad',
        times.length,
        'trials',
        Math.round((hits / shots) * 100) + '% hits',
        'median',
        ((times[19] + times[20]) / 2).toFixed(2),
        'range',
        times[0].toFixed(2),
        times[39].toFixed(2),
      )
    }
} finally {
  Math.random = random
  world.free()
}
