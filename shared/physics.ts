import { scales } from './aim'
import R from '@dimforge/rapier3d-compat'
import { V, Player, Input, add, clamp, rules as r, forward, unit } from './config'
let init: Promise<void>
const obj = (v: V) => ({ x: v[0], y: v[1], z: v[2] })
export async function physics(buffer: Uint8Array) {
  await (init ??= R.init())
  const w = new R.World({ x: 0, y: -18, z: 0 }),
    view = new DataView(buffer.buffer, buffer.byteOffset),
    size = view.getUint32(12, true)
  const json = JSON.parse(new TextDecoder().decode(buffer.subarray(20, 20 + size)))
  function attr(i: number) {
    const a = json.accessors[i],
      b = json.bufferViews[a.bufferView],
      T = a.componentType === 5126 ? Float32Array : a.componentType === 5123 ? Uint16Array : Uint32Array
    return new T(
      buffer.buffer as ArrayBuffer,
      buffer.byteOffset + 28 + size + (a.byteOffset || 0) + (b.byteOffset || 0),
      a.count * (a.type === 'VEC3' ? 3 : 1),
    )
  }
  const surfaces = new Map<number, string>()
  const slabs: { left: number; right: number; height: number; handle: number }[] = []
  for (const m of json.meshes)
    for (const p of m.primitives) {
      const vertices = attr(p.attributes.POSITION) as Float32Array
      // The original level exports 24 vertices per box. Large coplanar floor triangles
      // caused intermittent lateral normals on horizontal capsule sweeps.
      if (['Terrain', 'CanalBed', 'Bounds', 'Bus'].includes(m.name) && vertices.length % 72 === 0) {
        for (let start = 0; start < vertices.length; start += 72) {
          const box = vertices.subarray(start, start + 72)
          const axes = [0, 1, 2].map((i) => box.filter((_, j) => j % 3 === i))
          const half = axes.map((a) => (Math.max(...a) - Math.min(...a)) * 0.5)
          const center = axes.map((a, i) => Math.min(...a) + half[i])
          const boxCollider = w.createCollider(
            R.ColliderDesc.cuboid(half[0], half[1], half[2]).setTranslation(center[0], center[1], center[2]),
          )
          if (m.name === 'Terrain' || m.name === 'CanalBed')
            slabs.push({
              left: Math.min(...axes[0]),
              right: Math.max(...axes[0]),
              height: Math.max(...axes[1]),
              handle: boxCollider.handle,
            })
        }
        continue
      }
      const fixed = w.createCollider(
        R.ColliderDesc.trimesh(
          vertices,
          new Uint32Array(attr(p.indices)),
          R.TriMeshFlags.FIX_INTERNAL_EDGES | R.TriMeshFlags.MERGE_DUPLICATE_VERTICES,
        ),
      )
      surfaces.set(fixed.handle, m.name)
    }
  function surface([x, y, z]: V) {
    if (y < -0.24) return 'water'
    const hit = w.castRay(
      new R.Ray({ x, y: y + 0.32, z }, { x: 0, y: -1, z: 0 }),
      0.75,
      true,
      R.QueryFilterFlags.ONLY_FIXED,
    )
    const name = hit && surfaces.get(hit.collider.handle)
    if (name === 'Roofs') return 'tile'
    if (name && ['Ramps', 'Footbridge', 'Balconies', 'Crates'].includes(name)) return 'wood'
    if (name === 'Platforms' || name === 'Garage') return 'floor'
    if (name) return 'concrete'
    if (
      Math.abs(x + 27) < 3.5 ||
      (Math.abs(x - 12) < 4 && z >= -34 && z <= 16) ||
      (x > -31 && (Math.abs(z - 10) < 4 || Math.abs(z + 54.25) < 3.35))
    )
      return 'road'
    if (x > 23 && z > 14) return z > 35 && z < 48 ? 'floor' : 'concrete'
    if (
      (x >= -21 && x < 49 && z < 6 && z > -54) ||
      (Math.abs(x) < 21 && z > 16 && z < 54) ||
      (Math.abs(z - 24) < 2.8 && x < 0) ||
      (x < -46 && Math.abs(z + 23) < 2)
    )
      return 'soil'
    return 'grass'
  }
  const body = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased()),
    cap = w.createCollider(R.ColliderDesc.capsule(0.54, 0.34), body)
  const ctrl = w.createCharacterController(0.018)
  ctrl.enableAutostep(0.303, 0.22, false)
  ctrl.enableSnapToGround(0.26)
  ctrl.setMaxSlopeClimbAngle(0.82)
  ctrl.setMinSlopeSlideAngle(0.98)
  w.step()
  function ray(a: V, d: V, len: number) {
    return w.castRay(new R.Ray(obj(a), obj(d)), len, true, R.QueryFilterFlags.ONLY_FIXED)?.timeOfImpact ?? len
  }
  const cameraBall = new R.Ball(0.15)
  function sweep(a: V, d: V, len: number) {
    return (
      w.castShape(
        obj(a),
        { x: 0, y: 0, z: 0, w: 1 },
        obj(d),
        cameraBall,
        0.01,
        len,
        true,
        R.QueryFilterFlags.ONLY_FIXED,
      )?.time_of_impact ?? len
    )
  }
  function move(p: Player, u: Input) {
    const dt = r.dt
    p.yaw = u.yaw
    p.pitch = u.pitch
    p.aim = u.aim
    p.shoulder += (u.shoulder - p.shoulder) * (1 - Math.exp(-dt * 16))
    p.crouch = u.crouch && p.ground && !u.fly && !u.jump
    p.duck += (+p.crouch - p.duck) * (1 - Math.exp(-dt * 20))
    p.sprint = u.sprint && !u.aim && !p.crouch
    // Share the evolving sight offset with server traces and input replay.
    const focus = u.aim && !u.melee && (!p.shield || u.fire)
    p.focus += (Number(focus) - p.focus) * (1 - Math.exp(-dt * 16))
    const wasGround = p.ground
    p.cooldown = Math.max(0, Math.round(p.cooldown / dt) - 1) * dt
    if (!u.fly && !u.missing) p.flightTime = 0
    if (!u.fly && !u.missing && p.fuel >= r.restart && p.cooldown < 1e-6) p.depleted = false
    if (p.fuel <= 0.0001) p.depleted = true
    p.flying = u.fly && !p.depleted && !p.cooldown
    let vy = p.v[1] - 21 * dt
    if (p.flying) {
      p.flightTime += dt
      p.fuel = Math.max(0, p.fuel - dt * r.burn)
      p.regen = r.delay
      // Reverse a fall progressively, retaining momentum from boost pads.
      vy = p.v[1] > 8 ? Math.max(8, vy) : Math.min(8, p.v[1] + r.thrust * dt)
      if (p.fuel < 0.0001 || p.flightTime >= r.duration - 1e-6) {
        p.flying = false
        p.fuel = 0
        p.cooldown = r.lockout
        p.depleted = true
      }
    } else if (p.ground) {
      if (u.jump) vy = 8
      p.regen -= dt
      if (p.regen <= 0) p.fuel = Math.min(r.fuel, p.fuel + dt * r.recharge)
    }
    const d = add(
        forward(u.yaw).map((a) => a * u.z),
        forward(u.yaw + Math.PI / 2),
        u.x,
      ),
      speed =
        ((p.flying
          ? r.fly
          : p.crouch
            ? r.walk * 0.54
            : p.sprint
              ? r.run * 1.14
              : Math.hypot(u.x, u.z) < 0.46
                ? r.walk / 0.46
                : r.run) *
          (p.p[1] < -0.25 ? 0.53 : 1) *
          (u.aim ? 0.72 : 1)) /
        Math.max(1, Math.hypot(u.x, u.z))
    const dx = d[0] * speed - p.v[0],
      dz = d[2] * speed - p.v[2]
    const accel = p.ground ? (u.x || u.z ? 76 : 104) : p.flying ? 36 : 26
    const fraction = Math.min(1, (dt * accel) / (Math.hypot(dx, dz) || 1))
    p.v[0] += dx * fraction
    p.v[2] += dz * fraction
    p.v[1] = clamp(vy, -24, Math.max(0, (r.ceiling - p.p[1]) / dt))
    cap.setTranslation({ x: p.p[0], y: p.p[1] + 0.898, z: p.p[2] })
    // Resolve a flat slab analytically only when the whole capsule sweep stays
    // over it. Near banks the full controller handles edges and shallow ramps.
    const x = p.p[0],
      next = x + p.v[0] * dt
    const slab = slabs.find(
      (b) =>
        Math.min(x, next) > b.left + 0.39 && Math.max(x, next) < b.right - 0.39 && p.p[1] >= b.height - 0.025,
    )
    ctrl.computeColliderMovement(
      cap,
      { x: p.v[0] * dt, y: p.v[1] * dt, z: p.v[2] * dt },
      R.QueryFilterFlags.ONLY_FIXED,
      undefined,
      slab ? (c) => c.handle !== slab.handle : undefined,
    )
    const m = ctrl.computedMovement()
    p.ground = p.v[1] <= 0 && ctrl.computedGrounded()
    if (slab && p.v[1] <= 0 && p.p[1] + m.y <= slab.height + 0.0002) {
      m.y = slab.height - p.p[1]
      p.ground = true
    }
    if ((p.ground && p.v[1] < 0) || (m.y < 0.0001 && p.v[1] > 0)) p.v[1] = 0
    const before = p.p
    p.p = [clamp(p.p[0] + m.x, -59, 59), clamp(p.p[1] + m.y, -0.82, r.ceiling), clamp(p.p[2] + m.z, -59, 59)]
    // Contact response is also the velocity seen by animation and prediction.
    for (const i of [0, 2]) {
      const actual = (p.p[i] - before[i]) / dt
      p.v[i] = Math.abs(actual) < 0.015 ? 0 : actual
    }
    const speed2 = Math.hypot(p.v[0], p.v[2]),
      side = p.v[0] * Math.cos(p.yaw) + p.v[2] * Math.sin(p.yaw),
      along = p.v[0] * Math.sin(p.yaw) - p.v[2] * Math.cos(p.yaw)
    const strafe = Math.abs(side) > Math.abs(along) * 1.15
    const cadence =
      p.ground && speed2 > 0.22
        ? (speed2 / ((strafe ? 2.2 : speed2 > 4 ? 2.6 : 1.52) * scales[p.skin])) *
          (along < 0 && !strafe ? -1 : 1)
        : 1
    p.landing = p.ground && !wasGround ? 0.16 : Math.max(0, p.landing - dt)
    p.motion = p.flying
      ? 'JETPACK_ACTIVE'
      : !p.ground
        ? p.v[1] > 0
          ? 'JUMPING'
          : 'DESCENDING'
        : p.landing
          ? 'LANDING'
          : speed2 > 4
            ? 'RUNNING'
            : speed2 > 0.22
              ? 'WALKING'
              : p.cooldown
                ? 'JETPACK_COOLDOWN'
                : 'GROUNDED'
    p.phase = (p.phase + 1 + cadence * dt) % 1
  }
  return { debug: () => w.debugRender(), move, ray, sweep, surface, free: () => w.free() }
}
export type Physics = Awaited<ReturnType<typeof physics>>
