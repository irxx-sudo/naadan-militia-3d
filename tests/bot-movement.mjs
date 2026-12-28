import { readFileSync } from 'node:fs'
import { Game } from '../shared/sim.ts'
import { physics } from '../shared/physics.ts'
const world = await physics(readFileSync('public/models/map_colliders.glb'))
let seed = 84173
Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
for (let d = 0; d <= 2; d++) {
  const g = new Game(world, false, d)
  g.fill(7)
  let moving = 0,
    ground = 0,
    thrust = 0
  for (let i = 0; i < 3600; i++) {
    g.step(new Map())
    g.drain()
    for (const p of g.s.players)
      if (!p.dead && g.bots.get(p.id).seen && Math.hypot(p.v[0], p.v[2]) > 0.22) {
        moving++
        if (p.ground) ground++
        if (p.flying) thrust++
      }
  }
  console.log({
    difficulty: d,
    moving,
    groundPct: (100 * ground) / moving,
    thrustPct: (100 * thrust) / moving,
  })
}
world.free()
