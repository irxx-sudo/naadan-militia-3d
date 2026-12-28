import { type Player, type Input, sub, unit, up, dist, rules, clamp, support } from '../shared/config'
import { sight, grip } from '../shared/aim'
import type { Physics } from '../shared/physics'

// Operates on look angles only, before the ordinary input packet is sent.
// No target IDs, hitboxes or damage overrides are sent to the server.
export class AimAssistController {
  gain = 1
  strength = 0
  target = ''
  dx = 0
  dy = 0
  inputX = 0
  inputY = 0
  private release = 0
  reset() {
    this.release = 0
    this.strength = this.dx = this.dy = this.inputX = this.inputY = 0
    this.target = ''
  }
  sensitivity(x: number, y: number) {
    this.inputX += x
    this.inputY += y
    return !this.target || x * this.dx + y * this.dy < 0 ? 1 : 1 - 0.22 * this.strength * this.gain
  }
  update(p: Player, players: Player[], phys: Physics, u: Input) {
    const mx = this.inputX,
      my = this.inputY
    this.inputX = this.inputY = 0
    this.release = Math.max(0, this.release - rules.dt)
    if (
      this.release > 0 ||
      p.dead ||
      u.melee ||
      p.blocking ||
      (p.shield && u.aim && !u.fire) ||
      (!u.aim && !u.fire && !mx && !my)
    ) {
      this.strength *= 0.6
      this.dx = this.dy = 0
      this.target = ''
      return
    }
    const scoped = u.aim && p.slots[p.slot].id === 4
    const cone = support.cone * (scoped ? 0.027 : u.aim ? 0.068 : 0.05)
    const { pivot, eye } = sight(phys, p, u.yaw, u.pitch)
    let best = Infinity,
      key = '',
      dx = 0,
      dy = 0
    for (const o of players) {
      if (o.id === p.id || o.dead || o.protected || (p.team && p.team === o.team)) continue
      const point = up(o.p, 1.08 - 0.31 * o.duck),
        delta = sub(point, pivot),
        r = Math.hypot(...delta)
      if (r < 1.25 || r > support.distance * (scoped ? 1.9 : 1)) continue
      const angle = Math.atan2(delta[0], -delta[2]) - u.yaw
      const x = Math.atan2(Math.sin(angle), Math.cos(angle)),
        y = Math.asin(delta[1] / r) - u.pitch
      const diff = Math.hypot(x, y)
      if (diff >= cone || r * (o.id === this.target ? 0.86 : 1) >= best) continue
      if (
        [eye, pivot, grip(p, u.yaw, u.pitch)].some(
          (a) => phys.ray(a, unit(sub(point, a)), dist(point, a)) < dist(point, a) - 0.01,
        )
      )
        continue
      key = o.id
      best = r * (key === this.target ? 0.86 : 1)
      dx = x
      dy = y
    }
    const error = Math.hypot(dx, dy),
      manual = Math.hypot(mx, my)
    if (!key || manual > cone * 0.58 || mx * dx + my * dy < -0.15 * manual * error) {
      // Leave space for a deliberate flick even if strafe or fire stays held.
      if (key && manual) this.release = 0.16
      this.target = ''
      this.strength *= 0.55
      this.dx = this.dy = 0
      return
    }
    if (this.target !== key) this.strength = 0
    this.target = key
    this.dx = dx
    this.dy = dy
    this.strength += (1 - error / cone - this.strength) * (1 - Math.exp(-rules.dt * 10))
    if (error < 0.003 || (!manual && !u.x && !u.z && !u.fly && !u.fire)) return
    const gain = Math.min(
      support.tracking * (u.aim ? 1 : 0.6) * this.strength,
      (support.tracking * 0.64 * rules.dt) / error,
    )
    u.yaw += dx * gain * this.gain
    u.pitch = clamp(u.pitch + dy * gain * this.gain, -1.35, 1.35)
  }
}
