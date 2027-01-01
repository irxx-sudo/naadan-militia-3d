import { type Player, type Input, sub, unit, up, dist, rules, clamp, support } from '../shared/config'
import { sight, grip } from '../shared/aim'
import type { Physics } from '../shared/physics'

export type AimDevice = 'touch' | 'tablet' | 'mouse' | 'trackpad' | 'keyboard'

// Device-specific tuning keeps mobile comfortable while respecting manual mouse precision.
// Never bypasses server-side hit validation, auto-fires, forces headshots or tracks through walls.
const deviceProfile: Record<AimDevice, { cone: number; slowdown: number; tracking: number; sticky: number }> = {
  touch: { cone: 1.18, slowdown: 0.34, tracking: 1.15, sticky: 0.92 },
  tablet: { cone: 1.1, slowdown: 0.3, tracking: 1.05, sticky: 0.88 },
  trackpad: { cone: 0.96, slowdown: 0.24, tracking: 0.92, sticky: 0.82 },
  keyboard: { cone: 1.08, slowdown: 0.22, tracking: 1.08, sticky: 0.86 },
  mouse: { cone: 0.72, slowdown: 0.14, tracking: 0.62, sticky: 0.75 },
}

// Weapon-specific multipliers (SMG/Rifle feel crisp, sniper tighter, melee excluded).
const weaponScale = [1.0, 1.05, 0.86, 0.82, 0.68, 0, 0, 0.92]

// Operates on look angles only, before the ordinary input packet is sent.
// No target IDs, hitboxes or damage overrides are sent to the server.
export class AimAssistController {
  gain = 1
  device: AimDevice = 'mouse'
  strength = 0
  target = ''
  dx = 0
  dy = 0
  inputX = 0
  inputY = 0
  private release = 0
  private lastVx = 0
  private lastVz = 0
  private checkSkip = 0

  reset() {
    this.release = 0
    this.strength = this.dx = this.dy = this.inputX = this.inputY = 0
    this.target = ''
    this.lastVx = this.lastVz = 0
    this.checkSkip = 0
  }

  sensitivity(x: number, y: number) {
    this.inputX += x
    this.inputY += y
    if (!this.target || x * this.dx + y * this.dy < 0) return 1
    const prof = deviceProfile[this.device]
    return clamp(1 - prof.slowdown * this.strength * this.gain, 0.56, 1)
  }

  update(p: Player, players: Player[], phys: Physics, u: Input) {
    const mx = this.inputX,
      my = this.inputY
    this.inputX = this.inputY = 0
    this.release = Math.max(0, this.release - rules.dt)

    const wId = p.slots[p.slot].id
    const wMult = weaponScale[wId] ?? 1

    if (
      this.release > 0 ||
      p.dead ||
      u.melee ||
      wMult <= 0 ||
      p.blocking ||
      (p.shield && u.aim && !u.fire) ||
      (!u.aim && !u.fire && !mx && !my)
    ) {
      this.strength *= 0.6
      this.dx = this.dy = 0
      this.target = ''
      return
    }

    const prof = deviceProfile[this.device]
    const scoped = u.aim && wId === 4
    const cone = support.cone * prof.cone * (scoped ? 0.027 : u.aim ? 0.068 : 0.052) * Math.max(0.75, wMult)
    const maxDist = support.distance * (scoped ? 1.9 : 1) * (wId === 2 ? 0.62 : 1)
    const { pivot, eye } = sight(phys, p, u.yaw, u.pitch)

    let bestScore = Infinity,
      key = '',
      dx = 0,
      dy = 0,
      chosenDist = 0,
      chosen: Player | undefined

    // Lightweight search with early distance/angle rejection before raycasts.
    for (const o of players) {
      if (o.id === p.id || o.dead || o.protected || (p.team && p.team === o.team)) continue
      const aimHeight = (o.flying ? 1.12 : 1.06) - 0.31 * o.duck
      const point = up(o.p, aimHeight)
      const delta = sub(point, pivot)
      const r = Math.hypot(delta[0], delta[1], delta[2])
      if (r < 1.25 || r > maxDist) continue

      const angle = Math.atan2(delta[0], -delta[2]) - u.yaw
      const x = Math.atan2(Math.sin(angle), Math.cos(angle))
      const y = Math.asin(clamp(delta[1] / r, -1, 1)) - u.pitch
      const diff = Math.hypot(x, y)
      if (diff >= cone) continue

      // Favor enemies near the crosshair and closer distances; stabilize current target.
      const distFactor = 0.72 + 0.28 * (r / maxDist)
      const score = (diff * 0.7 + (r / maxDist) * cone * 0.3) * distFactor * (o.id === this.target ? prof.sticky : 1)
      if (score >= bestScore) continue

      // Visibility check from eye, pivot and grip to guarantee no tracking through walls.
      const froms = [eye, pivot]
      // Skip expensive 3rd grip ray on far targets (>26m) on mobile touch for lower CPU pressure.
      if (r <= 26 || this.device === 'mouse') froms.push(grip(p, u.yaw, u.pitch))
      let blocked = false
      for (const a of froms) {
        const seg = sub(point, a)
        const d = Math.hypot(seg[0], seg[1], seg[2])
        if (phys.ray(a, unit(seg), d) < d - 0.01) {
          blocked = true
          break
        }
      }
      if (blocked) continue

      key = o.id
      chosen = o
      bestScore = score
      chosenDist = r
      dx = x
      dy = y
    }

    const error = Math.hypot(dx, dy),
      manual = Math.hypot(mx, my)

    // Immediate manual override when player flicks away or opposes target direction.
    if (!key || !chosen || manual > cone * 0.56 || mx * dx + my * dy < -0.14 * manual * error) {
      if (key && manual) this.release = 0.16
      this.target = ''
      this.strength *= 0.55
      this.dx = this.dy = 0
      return
    }

    if (this.target !== key) {
      this.strength = 0
      this.lastVx = chosen.v[0]
      this.lastVz = chosen.v[2]
    }
    this.target = key
    this.dx = dx
    this.dy = dy

    // Smooth lead damping for moving & flying targets without snapping or head-locking.
    const targetSpeed = Math.hypot(chosen.v[0], chosen.v[2], chosen.v[1] * 0.5)
    const distAttenuation = clamp(1 - (chosenDist / (maxDist * 1.18)) * 0.55, 0.38, 1)
    const airborneBoost = chosen.flying ? 1.12 : targetSpeed > 2 ? 1.06 : 1
    this.lastVx = this.lastVx * 0.7 + chosen.v[0] * 0.3
    this.lastVz = this.lastVz * 0.7 + chosen.v[2] * 0.3
    this.checkSkip = (this.checkSkip + 1) & 3

    const targetStrength = (1 - error / cone) * distAttenuation
    this.strength += (targetStrength - this.strength) * (1 - Math.exp(-rules.dt * 10))
    if (error < 0.0028 || (!manual && !u.x && !u.z && !u.fly && !u.fire)) return

    const gain = Math.min(
      support.tracking * prof.tracking * wMult * airborneBoost * (u.aim ? 1 : 0.62) * this.strength,
      (support.tracking * prof.tracking * 0.68 * rules.dt) / error,
    )
    u.yaw += dx * gain * this.gain
    u.pitch = clamp(u.pitch + dy * gain * this.gain, -1.35, 1.35)
  }
}
