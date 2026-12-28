import { regions } from '../shared/regions'
import { dress } from './wardrobe'
import { sprites, loadAtlas } from './atlas'
import { trace } from '../shared/sim'
import { sight, barrel, grip, scales } from '../shared/aim'
import { buildEnvironment, enhanceActorMaterials, enhanceWeaponMaterials, type EnvHandle } from './env'
import * as T from 'three'
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import {
  guns,
  manifest,
  Player,
  forward,
  up,
  add,
  sub,
  unit,
  dist,
  clamp,
  V,
  pickups,
} from '../shared/config'
import { State, FX, same } from '../shared/sim'
import { Physics, physics } from '../shared/physics'
import { prefs, mobile, targetFps, $ } from './settings'
import { yaw, pitch, focus, orbit, orbitPitch } from './input'
import { contact, spatial, sound, stopCue } from './audio'
import { bendKnees, reach } from './rig'

// Scratch objects to avoid per-frame GC allocations on mobile
const _v1 = new T.Vector3()
const _v2 = new T.Vector3()
const _v3 = new T.Vector3()
const _q1 = new T.Quaternion()
const _q2 = new T.Quaternion()
const _e1 = new T.Euler()
const _m1 = new T.Matrix4()
const _down = new T.Vector3(0, -1, 0)
const _frustum = new T.Frustum()
const _projScreen = new T.Matrix4()
export const labLens = { free: false, hit: false, collision: false, pos: new T.Vector3() }
let wire: T.LineSegments | undefined, balls: T.InstancedMesh | undefined
function debugView(s: State) {
  if (labLens.collision && !wire) {
    const data = phys.debug(),
      geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(data.vertices, 3))
    wire = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0xff9040 }))
    scene.add(wire)
  }
  if (wire) wire.visible = labLens.collision
  if (labLens.hit) {
    if (!balls) {
      balls = new T.InstancedMesh(
        new T.SphereGeometry(1, 8, 6),
        new T.MeshBasicMaterial({ color: 0x00ffac, wireframe: true, depthTest: false }),
        256,
      )
      balls.frustumCulled = false
      scene.add(balls)
    }
    let i = 0
    for (const p of s.players)
      if (!p.dead)
        for (const b of regions(p))
          balls.setMatrixAt(
            i++,
            new T.Matrix4().makeScale(b.r, b.r, b.r).setPosition(...(b.c as [number, number, number])),
          )
    balls.count = i
    balls.instanceMatrix.needsUpdate = true
  }
  if (balls) balls.visible = labLens.hit
}
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(63, 1, 0.045, 390),
  canvas = $('view') as HTMLCanvasElement
const renderer = new T.WebGLRenderer({
  canvas,
  alpha: true,
  antialias: prefs.quality !== 'Low',
  powerPreference: mobile ? 'default' : 'high-performance',
})
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.06
renderer.outputColorSpace = T.SRGBColorSpace
const vec = (p: V) => new T.Vector3().fromArray(p),
  pos = (o: T.Object3D) => o.getWorldPosition(new T.Vector3())
const loader = new GLTFLoader(),
  models: Record<string, GLTF> = {}
export let phys: Physics,
  rotation = -0.32
const sun = new T.DirectionalLight(0xffe7be, 2.35)
sun.position.set(-42, 76, 32)
sun.castShadow = true
// Tight shadow frustum + proper bias/normalBias eliminates mobile diagonal shadow acne
Object.assign(sun.shadow.camera, { left: -66, right: 66, top: 66, bottom: -66, near: 6, far: 185 })
sun.shadow.bias = -0.00045
sun.shadow.normalBias = 0.14
sun.shadow.radius = 2
sun.shadow.camera.updateProjectionMatrix()
const hemi = new T.HemisphereLight(0xd9efff, 0xc8a47c, 1.48)
const muzzleLight = new T.PointLight(0xffb852, 0, 8, 2)
let muzzleFlash = 0
scene.add(hemi, sun, muzzleLight)
renderer.shadowMap.type = T.PCFShadowMap
renderer.shadowMap.autoUpdate = false
const sky = document.createElement('canvas')
sky.width = 4
sky.height = 256
const bg = sky.getContext('2d')!,
  gradient = bg.createLinearGradient(0, 0, 0, 256)
gradient.addColorStop(0, '#2c7ec3')
gradient.addColorStop(0.52, '#a7d6ea')
gradient.addColorStop(0.68, '#f5e8cf')
gradient.addColorStop(1, '#7ea074')
bg.fillStyle = gradient
bg.fillRect(0, 0, 4, 256)
const tex = new T.CanvasTexture(sky)
tex.colorSpace = T.SRGBColorSpace
scene.background = tex
scene.fog = new T.FogExp2(0xd8e6de, 0.0046)
let quality = 1,
  autoTier = 1,
  autoCooldown = 0,
  dpr = 1,
  frames = 0,
  mark = 0,
  water: T.Object3D | undefined,
  palms: T.Object3D | undefined,
  env: EnvHandle | undefined
export let fps = 0
export const renderStats = () => ({
  drawCalls: renderer.info.render.calls,
  triangles: renderer.info.render.triangles,
  textures: renderer.info.memory.textures,
  geometries: renderer.info.memory.geometries,
  dpr: +dpr.toFixed(2),
  quality,
  targetFPS: targetFps(),
})
// The static shadow map must be baked while the arena is visible.
let rebake = true
function size() {
  renderer.setPixelRatio(dpr)
  renderer.setSize(innerWidth, innerHeight, false)
  cam.aspect = innerWidth / innerHeight
  cam.updateProjectionMatrix()
}
function applyTier() {
  const maxDpr = mobile ? 1.35 : 1.7
  dpr = Math.min(devicePixelRatio, [0.82, 1.12, 1.5][quality], maxDpr)
  cam.far = [260, 320, 420][quality]
  scene.fog = new T.FogExp2(0xd8e6de, quality === 0 ? 0.0054 : quality === 1 ? 0.0044 : 0.0038)
  renderer.shadowMap.enabled = quality > 0
  sun.shadow.map?.dispose()
  sun.shadow.map = null
  sun.shadow.mapSize.setScalar(quality === 2 ? 2048 : 1536)
  rebake = true
  renderer.shadowMap.needsUpdate = true
  env?.setQuality(quality)
  for (const a of actors.values()) a.setQuality(quality)
  size()
}
export function graphics() {
  quality =
    prefs.quality === 'High'
      ? 2
      : prefs.quality === 'Low'
        ? 0
        : prefs.quality === 'Auto'
          ? mobile
            ? autoTier
            : 2
          : 1
  autoCooldown = 0
  applyTier()
}
addEventListener('resize', size)
const minimap = document.createElement('canvas')
minimap.width = minimap.height = 512
function overhead() {
  const top = new T.OrthographicCamera(-60, 60, 60, -60, 0.1, 200)
  top.position.y = 100
  top.up.set(0, 0, -1)
  top.lookAt(0, 0, 0)
  renderer.setPixelRatio(1)
  renderer.setSize(512, 512, false)
  let fog = scene.fog
  scene.fog = null
  renderer.render(scene, top)
  minimap.getContext('2d')!.drawImage(canvas, 0, 0)
  scene.fog = fog
  size()
}
const radar = ($('radar') as HTMLCanvasElement).getContext('2d')!
function map(s: State, me: Player) {
  const c = radar
  c.save()
  c.fillStyle = '#162123'
  c.fillRect(0, 0, 240, 240)
  c.translate(120, 120)
  c.rotate(-yaw)
  c.translate(-me.p[0] * 4, -me.p[2] * 4)
  c.drawImage(minimap, -240, -240, 480, 480)
  for (const p of s.players)
    if (
      me !== p &&
      !p.dead &&
      (same(me, p) ||
        (dist(me.p, p.p) < 13 &&
          phys.ray(up(me.p), unit(sub(p.p, me.p)), dist(me.p, p.p)) >= dist(me.p, p.p) - 0.04))
    ) {
      c.fillStyle = same(me, p) ? '#49ddff' : '#ff583d'
      c.beginPath()
      c.arc(p.p[0] * 4, p.p[2] * 4, 6, 0, 7)
      c.fill()
      c.stroke()
    }
  c.restore()
  c.fillStyle = '#55ceff'
  c.lineWidth = 3
  c.beginPath()
  c.moveTo(120, 103)
  c.lineTo(132, 133)
  c.lineTo(120, 127)
  c.lineTo(108, 133)
  c.closePath()
  c.fill()
  c.stroke()
}
const circle = new T.PlaneGeometry(1.15, 1.15),
  shadow = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false })
const items: T.Group[] = [],
  rings: T.Mesh[] = []
const gear = (w: number) => {
  const o = models[manifest.equipment[w]].scene.clone()
  if (env) enhanceWeaponMaterials(o, env.envMap, quality)
  return o
}
export async function init() {
  graphics()
  await loadAtlas()
  let i = 0
  await Promise.all(
    Object.entries(manifest.models).map(async ([key, url]) => {
      if (key === 'map_colliders')
        phys = await physics(new Uint8Array(await (await fetch(url)).arrayBuffer()))
      else models[key] = await loader.loadAsync(url)
      $('loadbar').style.width = (++i / 18) * 100 + '%'
      $('status').textContent = i + ' / 18    ' + key.replaceAll('_', ' ').toUpperCase()
    }),
  )
  const world = models.map.scene
  scene.add(world)
  water = world.getObjectByName('Water')
  palms = world.getObjectByName('Coconut_Grove')
  world.traverse((o) => {
    if (o instanceof T.Mesh) {
      if (o !== water) {
        o.updateMatrix()
        o.matrixAutoUpdate = false
      }
      o.receiveShadow = o !== water
      o.castShadow = o !== water && o.name !== 'Beyond_Bounds' && o.name !== 'Village_Ground'
    }
  })
  env = buildEnvironment(renderer, scene, world, water, palms, quality)
  shadow.map = env.contactTex
  shadow.needsUpdate = true
  overhead()
  previews()
  const ringGeo = new T.RingGeometry(0.58, 0.66, 24)
  for (const { p, w } of pickups) {
    const o = gear(w)
    items.push(o)
    o.position.fromArray(p)
    scene.add(o)
    if (w < 6 || w === 7) o.rotation.y = Math.PI / 2
    const ring = new T.Mesh(
      ringGeo,
      new T.MeshBasicMaterial({
        color: w === 8 || w === 11 ? 0xbaff54 : w === 10 ? 0xffb83e : 0x70edff,
        transparent: true,
        opacity: 0.72,
        side: T.DoubleSide,
      }),
    )
    rings.push(ring)
    ring.position.copy(o.position)
    ring.position.y += 0.055
    ring.rotation.x = -Math.PI / 2
    scene.add(ring)
  }
}
export const thumbs: string[] = [],
  scenes: string[] = []
export let overview = ''
function previews() {
  overview = minimap.toDataURL('image/webp')
  const cam = new T.PerspectiveCamera(51, 1.5, 0.1, 135)
  renderer.setPixelRatio(1)
  renderer.setSize(300, 200, false)
  for (const x of [
    [6, 4, 13, -4, 2, 0],
    [15, 11, -10, 10, 5, -32],
    [-29, 5, 29, -43, 1, 16],
  ]) {
    cam.position.fromArray(x)
    cam.lookAt(x[3], x[4], x[5])
    renderer.render(scene, cam)
    scenes.push(canvas.toDataURL('image/webp'))
  }
  const stage = new T.Scene(),
    camera = new T.OrthographicCamera(-0.8, 0.8, 0.37, -0.37, 0.01, 10)
  stage.add(new T.HemisphereLight(0xfff9eb, 0xffdfbf, 2.1), sun.clone())
  renderer.setPixelRatio(1)
  renderer.setSize(320, 148, false)
  camera.position.z = 3
  for (let i = 0; i < 8; i++) {
    const model = gear(i)
    model.rotation.y = i === 6 ? 0.35 : -1.38
    const box = new T.Box3().setFromObject(model),
      span = box.getSize(new T.Vector3())
    const scale = Math.min(1.46 / span.x, 0.68 / span.y)
    model.scale.setScalar(scale)
    model.position.copy(box.getCenter(new T.Vector3())).multiplyScalar(-scale)
    stage.add(model)
    renderer.render(stage, camera)
    thumbs.push(canvas.toDataURL())
    model.removeFromParent()
  }
  size()
}
const bursts = Array.from({ length: 48 }, () => {
  const m = new T.Sprite(
    new T.SpriteMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
  )
  m.visible = false
  scene.add(m)
  return { m, life: 0, ttl: 0 }
})
let burstIndex = 0
function burst(p: V, i: number, size: number, ttl: number) {
  const f = bursts[burstIndex++ % bursts.length]
  f.life = f.ttl = ttl
  f.m.visible = true
  f.m.material.map = sprites[i]
  f.m.position.fromArray(p)
  f.m.scale.setScalar(size)
}
const sphere = new T.IcosahedronGeometry(1, 0)
const pool = Array.from({ length: 100 }, () => {
  let m = new T.Mesh(sphere, new T.MeshBasicMaterial({ transparent: true, depthWrite: false }))
  m.visible = false
  scene.add(m)
  return { m, life: 0, v: new T.Vector3() }
})
let cursor = 0
function spark(a: V, color: number, size = 0.08, to?: V) {
  const f = pool[cursor++ % (quality ? 100 : 45)],
    o = f.m
  f.life = to ? 0.082 : 0.24
  o.visible = true
  o.position.fromArray(a)
  o.material.color.setHex(color)
  o.quaternion.identity()
  f.v.set(Math.random() * 3 - 1.5, Math.random() * 3, Math.random() * 3 - 1.5)
  if (to) {
    o.lookAt(vec(to))
    o.position.lerp(vec(to), 0.5)
    o.scale.set(0.009, 0.009, dist(a, to) * 0.5)
    f.v.setScalar(0)
  } else o.scale.setScalar(size)
  return f
}
export function effect(e: FX) {
  if (e.kind === 'heal') return
  const a = e.p
  if (e.kind === 'kill' && e.victim) {
    stopCue('gun-' + e.victim)
    stopCue('reload-' + e.victim)
  }
  if (e.kind === 'load') {
    stopCue('gun-' + e.id)
    sound('load', a, 'combat', 0.7, '', 1, 'reload-' + e.id)
    return
  }
  if (e.kind === 'fire' || e.kind === 'trail') {
    const start = actors.get(e.id)?.tip()
    const x = start && dist(start, a) < 0.6 ? start : a
    if (e.to) spark(x, 0xffec99, 0.022, e.to)
    if (e.kind === 'fire' && e.w !== 5) {
      burst(x, 8, quality ? 0.56 : 0.42, 0.085)
      if (quality > 0 && dist(x, cam.position.toArray()) < 18) {
        muzzleLight.position.fromArray(x)
        muzzleLight.intensity = 2.6
        muzzleFlash = 0.055
      }
    }
    if (e.to && e.impact) burst(e.to, 13, 0.36, 0.13)
    if (e.kind === 'fire') {
      stopCue('reload-' + e.id)
      sound('fire' + e.w, a, 'combat', 0.83, '', 1, 'gun-' + e.id)
    }
  } else {
    if (e.kind !== 'hit' && e.kind !== 'land') sound(e.kind === 'pickup' && e.w === 11 ? 'boost' : e.kind, a)
    if (['hit', 'kill', 'blast', 'pickup'].includes(e.kind))
      burst(a, e.kind === 'pickup' ? 15 : 13, e.kind === 'blast' ? 2 : 0.54, 0.22)
  }
}
const actors = new Map<string, Actor>()
class Actor {
  root: T.Object3D
  mixer: T.AnimationMixer
  clips: Record<string, T.AnimationAction> = {}
  anim = ''
  label = document.createElement('span')
  shade = new T.Mesh(circle, shadow)
  weapon?: T.Object3D
  held = -1
  scale: number
  step = 0
  wasGround = false
  land = 0
  weights = new Map<string, number>()
  jets: T.Sprite[] = []
  jetGlows: T.Sprite[] = []
  restore = new Map<T.Object3D, T.Quaternion>()
  equip = 0
  glow = 0
  cleanup: Array<() => void>
  constructor(
    public skin: number,
    public style: number[] = [],
  ) {
    const src = models[manifest.characters[skin]]
    this.root = clone(src.scene)
    this.cleanup = dress(this.root, skin, style, models)
    if (env) enhanceActorMaterials(this.root, env.envMap, quality)
    this.scale = scales[skin]
    this.mixer = new T.AnimationMixer(this.root)
    for (let clip of src.animations) {
      let a = this.mixer.clipAction(clip)
      this.clips[clip.name] = a
      if (['Eliminated', 'Jump', 'Land', 'Shoot'].includes(clip.name)) {
        a.setLoop(T.LoopOnce, 1)
        a.clampWhenFinished = true
      }
    }
    for (const name of ['Aim', 'Shoot', 'Reload']) {
      const layer = src.animations.find((c) => c.name === name)!.clone()
      layer.tracks = layer.tracks.filter((t) =>
        /^(Spine|Chest|Head|Neck|Shoulder|UpperArm|LowerArm)/.test(t.name),
      )
      T.AnimationUtils.makeClipAdditive(
        layer,
        0,
        src.animations.find((c) => c.name === 'Idle')!,
      )
      const a = this.mixer.clipAction(layer)
      this.clips['upper' + name] = a
      if (name !== 'Aim') {
        a.setLoop(T.LoopOnce, 1)
        a.clampWhenFinished = true
      }
    }
    for (const side of ['R', 'L']) {
      const nozzle = this.root.getObjectByName('Thruster_' + side)!
      const flame = new T.Sprite(
        new T.SpriteMaterial({
          map: sprites[[10, 11, 10, 9][skin]],
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
      flame.center.set(0.5, 0.84)
      flame.visible = false
      nozzle.add(flame)
      this.jets.push(flame)
      const aura = new T.Sprite(
        new T.SpriteMaterial({
          map: sprites[8],
          color: skin === 1 ? 0x7be2ff : 0xffb347,
          depthWrite: false,
          blending: T.AdditiveBlending,
          opacity: 0.55,
        }),
      )
      aura.center.set(0.5, 0.65)
      aura.visible = false
      nozzle.add(aura)
      this.jetGlows.push(aura)
    }
    scene.add(this.root, this.shade)
    this.shade.rotation.x = -Math.PI / 2
    this.shade.scale.set(0.92, 0.72, 1)
    $('labels').append(this.label)
  }
  setQuality(q: number) {
    if (env) enhanceActorMaterials(this.root, env.envMap, q)
  }
  play(anim: string, dt: number, upper = '', speed = 0, reverse = false) {
    for (const [bone, q] of this.restore) bone.quaternion.copy(q)
    this.restore.clear()
    const gait = /^(Run|Walk|Strafe)/
    const old = this.clips[this.anim]
    if (old && gait.test(this.anim) && gait.test(anim) && anim !== this.anim) {
      this.clips[anim].time = (old.time / old.getClip().duration) * this.clips[anim].getClip().duration
    }
    const fade = 1 - Math.exp(-dt * 22)
    for (const key of [anim, upper]) {
      if (!key) continue
      const a = this.clips[key]
      if (!this.weights.has(key)) {
        const phase = gait.test(key) && gait.test(this.anim) ? a.time : 0
        a.reset().play()
        a.time = phase
        this.weights.set(key, this.anim ? 0 : 1)
      }
      if (key === anim) {
        const stride = key === 'Walk' ? 1.52 : key === 'Run' ? 2.6 : key.startsWith('Strafe') ? 2.2 : 0
        a.timeScale = stride
          ? clamp((speed * a.getClip().duration) / (stride * this.scale), 0.55, 2.4) * (reverse ? -1 : 1)
          : key === 'Land'
            ? 2.25
            : key === 'Jump'
              ? 1.65
              : 1
      }
    }
    for (const [k, w] of this.weights) {
      const a = this.clips[k],
        next = w + ((k === anim || k === upper ? 1 : 0) - w) * fade
      if (next < 0.001 && k !== anim && k !== upper) {
        a.stop()
        this.weights.delete(k)
      } else {
        a.setEffectiveWeight(next)
        this.weights.set(k, next)
      }
    }
    this.anim = anim
    this.mixer.update(dt)
    for (const k of ['UpperArm_L', 'UpperArm_R', 'LowerArm_L', 'LowerArm_R', 'Chest']) {
      const bone = this.root.getObjectByName(k)!
      this.restore.set(bone, bone.quaternion.clone())
    }
  }
  tip() {
    const o = this.weapon?.getObjectByName('FX_Origin')
    return o ? pos(o).toArray() : undefined
  }
  carry(w: number, elevation: number, swing = 0, az = 0, hand?: V) {
    const root = this.root,
      l = w === 6,
      socket = root.getObjectByName('WeaponSocket_' + (l ? 'L' : 'R'))!
    if (w !== this.held) {
      this.weapon?.removeFromParent()
      this.held = w
      this.weapon = gear(w)
      socket.add(this.weapon)
      this.equip = 0.095
    }
    const dest =
      hand && !l && w !== 5
        ? _v1.fromArray(hand)
        : this.root.localToWorld(_v1.set(l ? 0.19 : -0.155, l ? 1.1 : 1.17, l ? 0.49 : 0.245).multiplyScalar(this.scale))
    reach(root, l ? 'L' : 'R', dest)
    const dir = root
      .getWorldQuaternion(_q1)
      .multiply(_q2.setFromEuler(_e1.set(-elevation + this.equip * 2, l ? 0.32 : w === 5 ? swing : az, 0, 'YXZ')))
    this.weapon!.quaternion.copy(socket.getWorldQuaternion(_q2).invert().multiply(dir))
    if (!l && w !== 5) reach(root, 'L', this.weapon!.getObjectByName('Support_L')!.getWorldPosition(_v2))
  }
  update(p: Player, dt: number, me: boolean, s: State) {
    this.root.position.fromArray(p.p)

    const y = me ? yaw : p.yaw,
      tilt = me ? pitch : p.pitch
    const err = Math.PI - y - this.root.rotation.y
    this.root.rotation.y +=
      Math.atan2(Math.sin(err), Math.cos(err)) *
      (!this.anim || p.aim || p.actionTime > 0 ? 1 : 1 - Math.exp(-dt * 35))
    const run = Math.hypot(p.v[0], p.v[2]),
      side = p.v[0] * Math.cos(y) + p.v[2] * Math.sin(y)
    const along = p.v[0] * Math.sin(y) - p.v[2] * Math.cos(y)
    if (!this.wasGround && p.ground && this.air > 0.16) this.land = 0.19
    if (!p.ground) this.air += dt
    if (p.flying) this.wasJet = true
    if (p.ground && !this.wasGround) {
      if (!p.dead && this.air > 0.16) contact(phys.surface(p.p), p.p, me, this.wasJet ? 1.6 : 1.24, true)
      this.air = 0
      this.wasJet = false
      this.step = 0
    }
    this.wasGround = p.ground
    this.land -= dt
    const act = p.actionTime > 0 ? p.action : ''
    const anim = p.dead
      ? 'Eliminated'
      : p.flying
        ? 'Jetpack_Fly'
        : !p.ground
          ? p.v[1] > 0
            ? 'Jump'
            : 'Fall'
          : this.land > 0
            ? 'Land'
            : run < 0.22
              ? 'Idle'
              : Math.abs(side) > Math.abs(along) * 1.15
                ? side > 0
                  ? 'Strafe_Right'
                  : 'Strafe_Left'
                : run > 4
                  ? 'Run'
                  : 'Walk'
    const upper = p.dead
      ? ''
      : p.reload
        ? 'upperReload'
        : act === 'Shoot'
          ? 'upperShoot'
          : p.aim
            ? 'upperAim'
            : ''
    if (upper === 'upperShoot' && p.actionTime > this.lastShot) this.clips.upperShoot.reset()
    this.lastShot = p.actionTime
    this.play(anim, dt, upper, run, along < 0 && !anim.startsWith('Strafe'))
    this.equip = Math.max(0, this.equip - dt)
    if (!p.reload && this.weights.has('upperReload')) stopCue('reload-' + p.id)
    const camDist = me ? 0 : Math.hypot(p.p[0] - cam.position.x, p.p[1] - cam.position.y, p.p[2] - cam.position.z)
    const inView = me || camDist < 12 || _frustum.containsPoint(_v3.set(p.p[0], p.p[1] + 1, p.p[2]))
    if (!p.dead && (me || (inView && camDist < (quality === 0 ? 22 : 34)))) {
      if (p.duck > 0.001) bendKnees(this.root, 0.31 * this.scale * p.duck, this.restore)
      const w = p.blocking ? 6 : act === 'melee' ? 5 : p.slots[p.slot].id
      const { d, pivot } = sight(phys, p, y, tilt)
      const near = me || camDist < 20
      const target = near
        ? trace(phys, s.players, p, p.bot ? up(p.p, 1.36) : pivot, d, guns[w].range + 2).end
        : add(pivot, d, 25)
      const b = barrel(p, w, target, y, tilt)
      const recoil = act === 'Shoot' ? Math.max(0, p.actionTime - 0.11) * 0.31 : 0
      this.root.getObjectByName('Chest')!.rotateX(-tilt * 0.34)
      this.lower += ((p.reload ? 1 : 0) - this.lower) * (1 - Math.exp(-dt * 20))
      this.carry(w, b.el + recoil - this.lower * 0.52, 1.04 - p.actionTime * 5, y - b.az, b.hand)
    } else if (!p.dead && !me) {
      const w = p.blocking ? 6 : act === 'melee' ? 5 : p.slots[p.slot].id
      if (w !== this.held) {
        this.weapon?.removeFromParent()
        this.held = w
        this.weapon = gear(w)
        this.root.getObjectByName('WeaponSocket_' + (w === 6 ? 'L' : 'R'))!.add(this.weapon)
      }
    }
    if (this.weapon) this.weapon.visible = !p.dead
    // Soft contact shadow tracks ground beneath player and softens smoothly with height
    this.shade.position.set(p.p[0], p.p[1] + 0.032, p.p[2])
    this.shade.visible = !p.dead && p.ground
    if (this.shade.visible) {
      const sScale = 1 - Math.min(0.28, p.duck * 0.1)
      this.shade.scale.set(0.92 * sScale, 0.72 * sScale, 1)
    }
    this.glow += ((p.flying ? 1 : 0) - this.glow) * (1 - Math.exp(-dt * 26))
    for (let j = 0; j < this.jets.length; j++) {
      const jet = this.jets[j]
      const aura = this.jetGlows[j]
      jet.visible = this.glow > 0.035
      aura.visible = jet.visible && quality > 0
      if (!jet.visible) continue
      const flicker = 0.038 * Math.sin(this.mixer.time * 52 + j * 1.4)
      jet.material.opacity = this.glow
      jet.scale.set(0.24 + flicker * 0.4, 0.42 + flicker, 1)
      _v2.copy(_down).transformDirection(jet.parent!.matrixWorld).transformDirection(cam.matrixWorldInverse)
      const rot = Math.atan2(_v2.x, -_v2.y)
      jet.material.rotation = rot
      if (aura.visible) {
        aura.material.opacity = this.glow * (0.42 + 0.12 * Math.sin(this.mixer.time * 38))
        aura.scale.set(0.46 + flicker * 0.6, 0.56 + flicker * 1.4, 1)
        aura.material.rotation = rot
      }
    }
    if (p.ground && !p.dead && run > 0.24) {
      this.step += dt * run
      const stride = (anim.startsWith('Strafe') ? 1.1 : run > 4 ? 1.3 : 0.76) * this.scale
      if (this.step >= stride) {
        this.step %= stride
        contact(
          phys.surface(p.p),
          p.p,
          me,
          p.crouch ? 0.32 : p.sprint ? 1.15 : run > 4 ? 0.92 : run > 2 ? 0.71 : 0.46,
        )
      }
    } else this.step = 0
  }
  air = 0
  wasJet = false
  lastShot = 0
  lower = 0
  dispose() {
    this.cleanup.forEach((fn) => fn())
    this.jets.forEach((j) => j.material.dispose())
    this.jetGlows.forEach((j) => j.material.dispose())
    this.root.traverse((o) => {
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose()
    })
    this.root.removeFromParent()
    this.shade.removeFromParent()
    this.label.remove()
  }
}
export const fitting = { active: false, style: [] as number[], zoom: 1, anim: 'Idle' }
let hero: Actor | undefined
export function rotate(x: number) {
  rotation += x * 0.013
}
export function resetScene() {
  tags.clear()
  $('labels')
    .querySelectorAll('.damageNumber')
    .forEach((n) => n.remove())
  hero?.dispose()
  hero = undefined
  for (let a of actors.values()) a.dispose()
  actors.clear()
  for (const f of [...pool, ...bursts]) f.m.visible = false
  boom = 0
  fresh = true
}
let gallery: T.Group | undefined,
  selection = -1,
  age = 0
export function inspect(w: number) {
  if (w === selection) return
  gallery?.removeFromParent()
  gallery = undefined
  selection = w
  rotation = -0.32
  if (w < 0) return
  const item = gear(w),
    box = new T.Box3().setFromObject(item),
    span = box.getSize(new T.Vector3())
  item.position.copy(box.getCenter(new T.Vector3())).negate()
  gallery = new T.Group()
  gallery.add(item)
  gallery.scale.setScalar(Math.min(1.85 / Math.max(span.x, span.z), 1.45 / span.y))
  gallery.position.set(0, 1, 0)
  scene.add(gallery)
}
function menu(dt: number, t: number) {
  models.map.scene.visible = false
  if (env) {
    env.sky.visible = false
    env.mountains.visible = false
    if (env.grass) env.grass.visible = false
  }
  scene.background = null
  const outfit = fitting.active ? fitting.style : prefs.style
  if (!hero || hero.skin !== prefs.skin || hero.style !== outfit) {
    hero?.dispose()
    hero = new Actor(prefs.skin, outfit)
    age = 0
  }
  const a = hero
  age += dt
  a.root.visible = a.shade.visible = !gallery
  a.root.position.set(0, 0, 0)
  a.root.rotation.y = rotation + 0.045 * Math.sin(t * 0.7) + 0.36 * Math.exp(-age * 10)
  a.play(fitting.active ? fitting.anim : 'Idle', dt, '', fitting.anim === 'Run' ? 6 : 2)
  a.equip = Math.max(0, a.equip - dt)
  a.carry(0, -0.34, 0, 1.06)
  a.shade.position.set(0, 0.01, 0)
  if (gallery)
    gallery.rotation.set(0.12, rotation + (selection === 6 ? 0.56 : -1.12) + 0.09 * Math.sin(t), 0.08)
  cam.fov = fitting.active ? 33 / fitting.zoom : 33
  const h = gallery ? 1 : 1.27
  cam.position.set(0, h + 0.64, gallery ? 5.84 : 6.28)
  cam.lookAt(0, h, 0)
  const detail = document.body.dataset.screen === 'characters' || fitting.active || gallery
  cam.setViewOffset(
    innerWidth,
    innerHeight,
    innerWidth * (detail ? -0.19 : 0),
    innerHeight * (gallery ? 0 : detail ? 0.08 : 0.002),
    innerWidth,
    innerHeight,
  )
  for (const o of [...items, ...rings]) o.visible = false
}
let lastMap = 0,
  boom = 0,
  fresh = true
function arena(s: State, me: Player, dt: number, t: number) {
  hero?.dispose()
  hero = undefined
  models.map.scene.visible = true
  if (env) {
    env.sky.visible = true
    env.mountains.visible = true
    if (env.grass) env.grass.visible = quality > 0
  }
  if (rebake) {
    renderer.shadowMap.needsUpdate = true
    rebake = false
  }
  scene.background = tex
  cam.clearViewOffset()
  _projScreen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
  _frustum.setFromProjectionMatrix(_projScreen)
  for (const [id, actor] of actors)
    if (!s.players.some((p) => p.id === id)) {
      actor.dispose()
      actors.delete(id)
    }
  const flyers = new Map<string, V>()
  for (const p of s.players) {
    let a = actors.get(p.id)
    if (!a) {
      a = new Actor(p.skin, p.style)
      actors.set(p.id, a)
    }
    a.update(p, dt, p === me, s)
    if (p.flying) flyers.set('jet-' + p.id, p.p)
  }
  const viewYaw = yaw + orbit,
    viewPitch = clamp(pitch + orbitPitch, -1.38, 1.38)
  spatial(me.p, viewYaw, flyers, phys)
  const { eye, d, pivot } = sight(phys, me, viewYaw, viewPitch)
  const gunId = me.slots[me.slot].id
  const aim =
      me.aim &&
      !me.dead &&
      gunId !== 5 &&
      gunId !== 6 &&
      !me.blocking &&
      !(me.action === 'melee' && me.actionTime > 0),
    scoped = aim && gunId === 4,
    back = d.map((x) => -x)
  const zoom = 1 - Math.exp(-dt * 15)
  // Pull ADS boom back smoothly so bulky jetpacks never block the target sightline
  const desired = aim ? 2.65 : me.flying ? 3.55 : 3.28
  const limit = phys.sweep(pivot, back, 3.55)
  const targetBoom = Math.min(limit, desired)
  // Instant snap-in on wall collision prevents clipping; smooth pull-out prevents jitter
  boom = fresh || targetBoom < boom ? targetBoom : boom + (targetBoom - boom) * Math.min(1, dt * 11)
  cam.position.fromArray(add(pivot, back, boom))
  cam.rotation.set(
    viewPitch,
    -viewYaw,
    me.action === 'Shoot' ? Math.max(0, me.actionTime - 0.13) * prefs.shake * (me.flying ? 0.08 : 0.12) : 0,
    'YXZ',
  )
  const self = actors.get(me.id)!
  if (labLens.free) cam.position.copy(labLens.pos)
  self.root.visible = labLens.free || (boom > 0.85 && !scoped)
  const fov = scoped ? 24 : aim ? 45 : me.flying ? 65 : 61
  cam.fov += (fov - cam.fov) * (fresh ? 1 : zoom)
  focus(Math.tan((cam.fov * Math.PI) / 360) / Math.tan((61 * Math.PI) / 360))
  const mode = scoped ? 'scope' : aim ? 'focus' : 'normal'
  if ($('hud').dataset.aim !== mode) $('hud').dataset.aim = mode
  if ($('hud').dataset.gun !== String(gunId)) $('hud').dataset.gun = String(gunId)
  fresh = false
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
  arrow.position.y = 1.35 + 0.15 * Math.sin(t * 5)
  const aimed = trace(phys, s.players, me, pivot, d, guns[me.slots[me.slot].id].range + 2).victim
  const now = performance.now()
  for (const p of s.players) {
    if (me === p) continue
    const label = actors.get(p.id)!.label,
      ally = same(p, me),
      anchor = up(p.p, 1.25),
      delta = sub(anchor, eye)
    const tag = tags.get(p.id)
    const remaining = (tag?.until ?? 0) - now
    const onTarget = aimed === p && !p.dead
    const v = vec(up(p.p, 2.02 * scales[p.skin])).project(cam)
    const visible =
      (ally ? !p.dead : onTarget || remaining > 0) &&
      Math.abs(v.x) < 1 &&
      Math.abs(v.y) < 1 &&
      Math.abs(v.z) < 1 &&
      phys.ray(eye, unit(delta), Math.hypot(...delta)) >= Math.hypot(...delta) - 0.05
    label.hidden = !visible
    if (!visible) continue
    if (!label.children.length) label.innerHTML = '<strong></strong><output></output><i></i>'
    const hp = tag && remaining > 1500 ? tag.hp : p.hp
    label.children[0].textContent = (p.protected ? '◇ ' : '') + p.name
    label.children[1].textContent = ally ? '' : hp + '/100 HP'
    label.className = ally ? 'friend' : 'enemy'
    label.style.opacity = String(ally || onTarget ? 1 : Math.min(1, remaining / 400))
    label.style.setProperty('--life', hp + '%')
    label.style.setProperty('--tint', hp > 60 ? '#8ded40' : hp > 30 ? '#ffd134' : '#ff5847')
    label.style.transform =
      'translate(-50%,-100%) translate(' +
      ((v.x + 1) * innerWidth) / 2 +
      'px,' +
      ((1 - v.y) * innerHeight) / 2 +
      'px)'
  }
  items.forEach((o, i) => {
    const p = pickups[i],
      visible = dist(me.p, p.p) < (quality === 0 ? 26 : 50) && s.drops[i] === 0
    o.visible = rings[i].visible = visible
    if (!visible) return
    o.position.fromArray(p.p)
    rings[i].position.fromArray(up(p.p, 0.055))
    if (p.w !== 11) {
      o.rotation.y = t * 1.6 + i
      o.position.y = p.p[1] + 0.72 + Math.sin(t * 2 + i) * 0.12
    }
    rings[i].scale.setScalar(1 + 0.1 * Math.sin(t * 4 + i))
  })
  for (const b of s.orbs) burst(b.p, b.w === 3 ? 10 : 9, 0.36, 0.065)
  if (t - lastMap > 0.08) {
    map(s, me)
    lastMap = t
  }
}
export function draw(dt: number, t: number, s?: State, me?: Player) {
  if (muzzleFlash > 0) {
    muzzleFlash -= dt
    muzzleLight.intensity = Math.max(0, (muzzleFlash / 0.055) * 2.6)
  }
  for (const f of bursts)
    if (f.m.visible) {
      f.life -= dt
      f.m.material.opacity = Math.max(0, f.life / f.ttl)
      f.m.visible = f.life > 0
    }
  for (let f of pool)
    if (f.m.visible) {
      f.life -= dt
      f.m.material.opacity = clamp(f.life / 0.09, 0, 0.84)
      f.m.position.addScaledVector(f.v, dt)
      if (f.life < 0) f.m.visible = false
    }
  if (quality && water) water.position.y = 0.01 * Math.sin(t * 1.1)
  if (s && me && (wire || balls || labLens.hit || labLens.collision)) debugView(s)
  else {
    if (wire) wire.visible = false
    if (balls) balls.visible = false
  }
  if (s && me) arena(s, me, dt, t)
  else menu(dt, t)
  env?.update(t, quality, cam.position)
  renderer.render(scene, cam)
  frames++
  if (t - mark >= 2.5) {
    fps = Math.round(frames / (t - mark))
    if (prefs.quality === 'Auto' && frames > 4) {
      const target = targetFps()
      const slow = fps < target * 0.72
      const fast = fps > target * 0.94
      autoCooldown = Math.max(0, autoCooldown - (t - mark))
      // Gradual DPR adjustment first (smooth, no sudden hitching)
      const capDpr = Math.min(devicePixelRatio, mobile ? 1.5 : 1.7)
      let n = clamp(
        dpr + (slow ? -0.1 : fast ? 0.05 : 0),
        0.72,
        capDpr,
      )
      if (Math.abs(n - dpr) >= 0.04) {
        dpr = n
        size()
      }
      // Step quality tier only on sustained slow/fast frames with hysteresis cooldown
      if (autoCooldown <= 0) {
        if (slow && dpr <= 0.8 && autoTier > 0) {
          autoTier--
          quality = autoTier
          autoCooldown = 6
          applyTier()
        } else if (fast && dpr >= capDpr - 0.05 && autoTier < (mobile ? 1 : 2)) {
          autoTier++
          quality = autoTier
          autoCooldown = 10
          applyTier()
        }
      }
    }
    mark = t
    frames = 0
  }
}

export function pose(id: string) {
  const a = actors.get(id)
  if (!a) return
  const socket = a.root.getObjectByName('WeaponSocket_' + (a.held === 6 ? 'L' : 'R'))!
  return {
    fov: cam.fov,
    anim: a.anim,
    upper: [...a.weights.keys()].filter((k) => k.startsWith('upper')),
    clips: Object.keys(a.clips).length,
    attached: !!a.weapon && a.weapon.parent === socket,
    jets: a.jets.filter((j) => j.visible && j.parent?.name.startsWith('Thruster_')).length,
    muzzle: a.tip(),
    feet: ['L', 'R'].map((side) => pos(a.root.getObjectByName('Foot_' + side)!).y),
    camera: cam.position.toArray(),
    direction: cam.getWorldDirection(new T.Vector3()).toArray(),
  }
}

const beacon = new T.Group()
for (const [r, h, opacity] of [
  [1.5, 0.04, 1],
  [1.8, 0.01, 0.38],
  [1.34, 0.16, 0.4],
]) {
  const ring = new T.Mesh(
    new T.RingGeometry(r - 0.12, r, 48),
    new T.MeshBasicMaterial({ color: 0xffcf31, side: T.DoubleSide, transparent: true, opacity }),
  )
  ring.rotation.x = -Math.PI / 2
  ring.position.y = h
  beacon.add(ring)
}
const arrow = new T.Mesh(new T.ConeGeometry(0.28, 0.45, 4), new T.MeshBasicMaterial({ color: 0xffce33 }))
arrow.rotation.z = Math.PI
beacon.add(arrow)
export function checkpoint(at: V | null) {
  if (!at) {
    beacon.removeFromParent()
    return
  }
  beacon.position.fromArray(at)
  scene.add(beacon)
}
const tags = new Map<string, { until: number; hp: number }>()
let serial = 0
export function feedback(e: FX, local: string) {
  if (e.id !== local) return
  const heal = e.kind === 'heal'
  if (e.kind !== 'hit' && !heal) return
  if (!heal) tags.set(e.victim!, { until: performance.now() + 1900, hp: e.hp! })
  const head = e.parts?.includes('head')
  const el = document.createElement('div')
  const point = vec(up(e.p, 0.3)).project(cam)
  el.className = 'damageNumber ' + (heal ? 'healing' : head ? 'critical' : '')
  el.textContent = (heal ? '+' : '') + e.amount + (head ? ' HEADSHOT' : '')
  el.style.left = heal ? '15vw' : clamp((1 + point.x) * 50 + 4 + (serial % 3) * 2, 4, 86) + 'vw'
  el.style.top = heal ? '17vh' : clamp((1 - point.y) * 50 + 4 * (serial++ % 3), 18, 87) + 'vh'
  $('labels').append(el)
  setTimeout(() => el.remove(), 850)
}
