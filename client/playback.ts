import { add, sub, dist, rules, type V, type Player } from '../shared/config'
import type { State } from '../shared/sim'
const mix = (a: V, b: V, t: number) => add(a, sub(b, a), t)
const turn = (a: number, b: number, t: number) => a + t * Math.atan2(Math.sin(b - a), Math.cos(b - a))
// Render between fixed samples. Server state and the next prediction never read these poses.
export class Playback {
  previous = new Map<string, V>()
  snapshots: State[] = []
  clock = 0
  error = [0, 0, 0]
  before(s: State) {
    for (const p of s.players) this.previous.set(p.id, p.p)
  }
  receive(s: State, old: Player | undefined, p: Player) {
    if (old && !old.dead && !p.dead && dist(old.p, p.p) < 1.5) {
      const correction = sub(p.p, old.p)
      const prev = this.previous.get(p.id)
      if (prev) this.previous.set(p.id, add(prev, correction))
      this.error = sub(this.error, correction)
    } else {
      this.error = [0, 0, 0]
      this.previous.delete(p.id)
    }
    if (!this.snapshots.length || Math.abs(s.tick - this.clock) > 10) {
      this.clock = s.tick - 3
      this.snapshots = []
    }
    this.snapshots.push(s)
    if (this.snapshots.length > 8) this.snapshots.shift()
  }
  sample(s: State, id: string, dt: number, alpha: number) {
    const online = this.snapshots.length > 0
    this.clock = Math.min(
      s.tick,
      this.clock + (dt / rules.dt) * Math.min(1.16, Math.max(0.87, 1 + (s.tick - this.clock - 3) * 0.04)),
    )
    while (this.snapshots.length > 2 && this.snapshots[1].tick <= this.clock) this.snapshots.shift()
    const [a, b] = this.snapshots
    this.error = this.error.map((x) => x * Math.exp(-dt * 18))
    const players = s.players.map((p) => {
      if (p.id === id || !online) {
        const v = this.previous.get(p.id)
        const at = v && dist(v, p.p) < 1.6 ? mix(v, p.p, alpha) : p.p
        return { ...p, p: p.id === id ? add(at, this.error) : at }
      }
      const from = a.players.find((o) => o.id === p.id),
        to = b?.players.find((o) => o.id === p.id)
      if (!from || !to || from.dead || to.dead || dist(from.p, to.p) > 4) return p
      const f = Math.max(0, Math.min(1, (this.clock - a.tick) / (b.tick - a.tick)))
      return {
        ...(f < 0.5 ? from : to),
        p: mix(from.p, to.p, f),
        yaw: turn(from.yaw, to.yaw, f),
        focus: from.focus + (to.focus - from.focus) * f,
        v: mix(from.v, to.v, f),
        shoulder: from.shoulder + (to.shoulder - from.shoulder) * f,
        duck: from.duck + (to.duck - from.duck) * f,
        pitch: turn(from.pitch, to.pitch, f),
      }
    })
    return { ...s, players }
  }
}
