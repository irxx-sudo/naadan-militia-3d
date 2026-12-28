import { add, sub, unit, up, forward, dist, type V, type Player } from './config'
import type { Physics } from './physics'
// [height, length] of FX_Origin in weapon space, metres. Grip is the GLB origin.
export const tips = [
  [0.09672, 0.67704],
  [0.1111, 0.4741],
  [0.0806, 0.71052],
  [0.12012, 0.45012],
  [0.1144, 0.90816],
  [0, 0],
  [0, 0],
  [0.1054, 0.64635],
]
export const scales = [1, 0.918, 1.04, 1.06]
export function sight(phys: Physics, p: Player, yaw = p.yaw, pitch = p.pitch) {
  const d = forward(yaw, pitch),
    right = forward(yaw + Math.PI / 2),
    vertical = forward(yaw, pitch + Math.PI / 2)
  const eye = up(p.p, 1.36 - 0.34 * p.duck),
    focus = p.focus
  // Retract the lateral part first. Axial camera retraction never changes the centre ray.
  const off = add(
    right.map((x) => x * p.shoulder * (0.57 - 0.25 * focus)),
    vertical,
    0.32 - 0.1 * focus,
  )
  const direction = unit(off),
    pivot = add(eye, direction, phys.sweep(eye, direction, Math.hypot(...off)))
  return { eye, d, pivot, right }
}
export function grip(p: Player, yaw: number, pitch: number) {
  const k = scales[p.skin]
  return add(
    add(up(p.p, (1.19 - 0.31 * p.duck) * k), forward(yaw + Math.PI / 2), 0.235 * k),
    forward(yaw, pitch),
    0.245 * k,
  )
}
export function barrel(p: Player, w: number, target: V, yaw = p.yaw, pitch = p.pitch) {
  const hand = grip(p, yaw, pitch)
  // Inside the barrel length, aim forward into cover instead of swivelling backwards.
  const sightline = forward(yaw, pitch)
  const q = sub(target, hand)
  const depth = q.reduce((sum, n, i) => sum + n * sightline[i], 0)
  if (depth < 1.1) for (let i = 0; i < 3; i++) q[i] += sightline[i] * (1.1 - depth)
  const [h, z] = tips[w]
  const az = Math.atan2(q[0], -q[2])
  const el =
    Math.atan2(q[1], Math.hypot(q[0], q[2])) -
    Math.asin(Math.min(0.99, h / Math.max(0.001, dist(target, hand))))
  const d = forward(az, el)
  return { hand, d, tip: add(add(hand, d, z), forward(az, el + Math.PI / 2), h), az, el }
}
