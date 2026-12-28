import manifest from './manifest.json'
import nav from './navigation.json'
export { manifest, nav }
export const names = ['Kunjumon', 'Ammini Amma', 'Driver Babu', 'Shibu']
export const roles = ['Tea master', 'Super granny', 'Bus driver', 'Sevens striker']
export const rules = {
  dt: 1 / 30,
  seconds: 300,
  respawn: 5,
  lockout: 8,
  thrust: 32,
  duration: 4,
  restart: 20,
  protect: 2.5,
  recoveryDelay: 6,
  recoveryRate: 5,
  hp: 100,
  fuel: 100,
  burn: 25,
  recharge: 30,
  delay: 0.75,
  ceiling: 18,
  walk: 3.5,
  run: 7.7,
  fly: 10,
  max: 8,
  chat: 3,
}
export const support = { strength: 0.85, cone: 1, distance: 34, tracking: 0.12 }
export const ai = { difficulty: 1, accuracy: 1, reaction: 1, jump: 1, flight: 1 }
export const guns = [
  { name: 'Kasavu', dmg: 14, rate: 1 / 10, reload: 1.6, cap: 30, range: 65, spread: 0.017 },
  { name: 'Auto-Spark', dmg: 10, rate: 1 / 13, reload: 1.35, cap: 50, range: 38, spread: 0.035 },
  { name: 'Air-Burst', dmg: 55 / 8, rate: 1 / 1.5, reload: 2, cap: 7, range: 19, spread: 0.115 },
  { name: 'Thenga', dmg: 75, rate: 1.25, reload: 2.2, cap: 4, range: 52, spread: 0.012, speed: 27 },
  { name: 'Paddy-Field', dmg: 65, rate: 1, reload: 2.5, cap: 5, range: 130, spread: 0.002 },
  { name: 'Urumi', dmg: 25, rate: 0.45, reload: 0, cap: 0, range: 2.7, spread: 0 },
  { name: 'Elaneer', dmg: 0, rate: 0, reload: 0, cap: 0, range: 0, spread: 0 },
  { name: 'Chenda', dmg: 30, rate: 0.5, reload: 2.1, cap: 9, range: 30, spread: 0.028, speed: 39 },
]
export type V = number[]
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x)),
  dist = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]),
  add = (a: V, b: V, k = 1) => a.map((x, i) => x + b[i] * k),
  sub = (a: V, b: V) => add(a, b, -1),
  up = (a: V, h = 1.32) => [a[0], a[1] + h, a[2]],
  unit = (a: V) => {
    const n = Math.hypot(...a) || 1
    return a.map((x) => x / n)
  },
  forward = (yaw: number, pitch = 0) => [
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  ]
export const spawns = Object.entries(manifest.markers)
  .filter(([k]) => k.startsWith('Spawn'))
  .map((e) => e[1])
export const pickups = Object.entries(manifest.markers)
  .filter(([k]) => /Pickup|Boost/.test(k))
  .map(([k, p]) => ({
    p,
    w: k.startsWith('Health')
      ? 8
      : k.startsWith('Ammo')
        ? 9
        : k.startsWith('Fuel')
          ? 10
          : k.startsWith('Boost')
            ? 11
            : 6,
  }))
for (let i = 0; i < 8; i++) {
  const a = spawns[i],
    near = nav.waypoints.filter(
      (n) => n.id >= 80 && dist(n.position, a) > 3 && dist(n.position, a) < 9 && n.position[1] < 1,
    )
  if (near.length) pickups.push({ p: near[0].position, w: [4, 1, 3, 7, 2, 1, 4, 2][i] })
}
for (const [n, w] of [
  [9, 3],
  [10, 4],
  [17, 1],
  [19, 7],
  [24, 2],
  [12, 1],
]) {
  const a = nav.waypoints[n].position
  const near = nav.waypoints.find((v) => v.id > 80 && dist(v.position, a) > 3 && dist(v.position, a) < 6)
  if (near) pickups.push({ p: near.position, w })
}
export const empty = () => ({
  seq: 0,
  x: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  sprint: false,
  crouch: false,
  shoulder: 1,
  jump: false,
  fly: false,
  fire: false,
  reload: false,
  aim: false,
  melee: false,
  use: false,
  missing: false,
  manualSupply: false,
  takeWeapon: false,
  slot: -1,
})
export type Input = ReturnType<typeof empty>
export function validate(raw: any): Input | null {
  if (
    !raw ||
    !Number.isSafeInteger(raw.seq) ||
    raw.seq < 0 ||
    raw.seq > 1e8 ||
    ![-1, 0, 1].includes(raw.slot)
  )
    return null
  const out = empty()
  for (const key of ['jump', 'fly', 'fire', 'reload', 'aim', 'melee', 'use'] as const) {
    if (typeof raw[key] !== 'boolean') return null
    out[key] = raw[key]
  }
  for (const k of ['x', 'z', 'yaw', 'pitch'] as const) {
    if (!Number.isFinite(raw[k]) || Math.abs(raw[k]) > (k === 'yaw' ? 10000 : k === 'pitch' ? 1.46 : 1.001))
      return null
    out[k] = raw[k]
  }
  return {
    ...out,
    crouch: raw.crouch === true,
    sprint: raw.sprint === true,
    shoulder: raw.shoulder === -1 ? -1 : 1,
    manualSupply: raw.manualSupply === true,
    takeWeapon: raw.takeWeapon === true,
    slot: raw.slot,
    seq: raw.seq,
  }
}
export const nickname = (v: unknown) =>
  typeof v === 'string'
    ? v
        .replace(/[^\p{L}\p{M}\p{N} _-]/gu, '')
        .trim()
        .slice(0, 18) || 'Player'
    : 'Player'
export const clip = (id: number) => ({ id, n: guns[id].cap, reserve: guns[id].cap * 3 })
export function player(id: string, name: string, skin: number, bot = false, team = 0) {
  return {
    id,
    name,
    skin,
    style: [] as number[],
    bot,
    team,
    p: [0, 0, 0],
    v: [0, 0, 0],
    yaw: 0,
    pitch: 0,
    focus: 0,
    shoulder: 1,
    duck: 0,
    crouch: false,
    sprint: false,
    hp: rules.hp,
    hurtTick: 0,
    born: 0,
    fuel: rules.fuel,
    motion: 'GROUNDED',
    landing: 0,
    flightTime: 0,
    cool: 0,
    regen: 0,
    cooldown: 0,
    phase: 0,
    killer: '',
    fatalWeapon: -1,
    deathTick: -1,
    shield: 0,
    blocking: false,
    protected: 0,
    dead: 0,
    kills: 0,
    deaths: 0,
    slot: 0,
    slots: [clip(0), clip(1)],
    reload: 0,
    ground: false,
    flying: false,
    depleted: false,
    aim: false,
    action: '',
    actionTime: 0,
    ack: 0,
  }
}
export type Player = ReturnType<typeof player>
