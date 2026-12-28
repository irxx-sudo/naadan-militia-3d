import poses from './poses.json'
import { Player, V, up, add, sub } from './config'
import { scales } from './aim'
export type Region = 'head' | 'torso' | 'arm' | 'leg'
export const multiplier = { head: 1.5, torso: 1, arm: 0.9, leg: 0.8 }
// Runtime hit volumes interpolate samples of the same clips as the render rig.
// World transforms use the same pi-yaw rotation as Actor.update.
export function regions(p: Player) {
  const sin = Math.sin(p.yaw),
    cos = Math.cos(p.yaw),
    k = scales[p.skin]
  const side = p.v[0] * cos + p.v[2] * sin,
    along = p.v[0] * sin - p.v[2] * cos
  const data = poses[p.skin]
  const cycle = p.flying
    ? data.Jetpack_Fly
    : !p.ground && Math.abs(p.v[1]) > 0.01
      ? p.v[1] > 0
        ? data.Jump
        : data.Fall
      : Math.hypot(side, along) < 0.22
        ? data.Idle
        : Math.abs(side) > Math.abs(along) * 1.15
          ? side > 0
            ? data.Strafe_Right
            : data.Strafe_Left
          : Math.hypot(side, along) > 4
            ? data.Run
            : data.Walk
  const f = p.phase * 8,
    i = Math.floor(f) % 8
  function bone(n: number) {
    const a = cycle[i][n],
      b = cycle[(i + 1) % 8][n]
    const [x, y, z] = a.map((v, j) => {
      const value = v + (b[j] - v) * (f % 1)
      const blend = n < 4 ? p.focus : n >= 5 && (n - 5) % 6 < 3 ? 0.85 : 0
      return (value + (data.Aim[2][n][j] - value) * blend) * 0.001
    })
    const knee = n === 9 || n === 15,
      foot = n === 10 || n === 16
    const drop = 0.31 * k * p.duck
    const forwardZ = z + (knee ? Math.sqrt(Math.max(0, drop * (0.35 * k - drop * 0.25))) : 0)
    return [
      p.p[0] - cos * x + sin * forwardZ,
      p.p[1] + y - (foot ? 0 : knee ? drop * 0.5 : drop),
      p.p[2] - sin * x - cos * forwardZ,
    ]
  }
  const balls: { c: V; r: number; part: Region }[] = []
  function put(c: V, r: number, part: Region) {
    balls.push({ c, r: r * k, part })
  }
  put(up(bone(0), 0.119 * k), 0.181, 'head')
  put(bone(2), 0.238, 'torso')
  put(bone(3), 0.228, 'torso')
  put(bone(4), 0.205, 'torso')
  for (const n of [5, 11]) {
    for (const j of [0, 1, 3, 4]) {
      const a = bone(n + j),
        dir = sub(bone(n + j + 1), a)
      for (const t of [0, 0.5, 1]) put(add(a, dir, t), j < 2 ? 0.097 : 0.118, j < 2 ? 'arm' : 'leg')
    }
  }
  return balls
}
