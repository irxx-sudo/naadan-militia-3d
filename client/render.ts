import * as net from './network'
import { regions } from '../shared/regions'
import { dress } from './wardrobe'
import { sprites, loadAtlas } from './atlas'
import { trace } from '../shared/sim'
import { sight, barrel, grip, scales } from '../shared/aim'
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
import { prefs, mobile, save, $ } from './settings'
import { yaw, pitch, focus, orbit, orbitPitch } from './input'
import { contact, spatial, sound, stopCue } from './audio'
import { bendKnees, reach } from './rig'
import { probeDevice, profiles, FrameGovernor, normalizePreset, type DeviceInfo, type PresetName } from './graphics'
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
  antialias: prefs.aa && prefs.quality !== 'Low' && prefs.quality !== 'Battery Saver',
  powerPreference:
    prefs.quality === 'Low' || prefs.quality === 'Battery Saver'
      ? 'low-power'
      : prefs.quality === 'High' || prefs.quality === 'Ultra'
        ? 'high-performance'
        : 'default',
})
export const deviceInfo: DeviceInfo = probeDevice(renderer.getContext())
// On very first launch only, apply smart device default (High on capable Apple/Desktop, else Recommended).
// Respects previously saved preferences (including migrated "Auto" -> "Recommended").
if (!prefs.gfxFirstLaunchDone) {
  let hasSavedQuality = false
  try {
    hasSavedQuality = !!JSON.parse(localStorage.getItem('junction.v1') || '{}').quality
  } catch {}
  if (!hasSavedQuality) {
    prefs.quality = deviceInfo.firstLaunchPreset
  }
  prefs.gfxFirstLaunchDone = true
  save()
}
let lastSuggest = 0
const governor = new FrameGovernor()
let contextLost = false
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  contextLost = true
})
canvas.addEventListener('webglcontextrestored', () => {
  contextLost = false
  graphics()
  renderer.shadowMap.needsUpdate = true
})
const vec = (p: V) => new T.Vector3().fromArray(p),
  pos = (o: T.Object3D) => o.getWorldPosition(new T.Vector3())
const loader = new GLTFLoader(),
  models: Record<string, GLTF> = {}
export let phys: Physics,
  rotation = -0.32
let sun = new T.DirectionalLight(0xffefd3, 2.23)
sun.position.set(-42, 76, 32)
sun.castShadow = true
Object.assign(sun.shadow.camera, { left: -86, right: 86, top: 86, bottom: -86, near: 1, far: 205 })
sun.shadow.bias = -0.00013
sun.shadow.normalBias = 0.024
sun.shadow.camera.updateProjectionMatrix()
const hemi = new T.HemisphereLight(0xfffaff, 0xffe1cc, 1.72)
scene.add(hemi, sun)
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
const sky = document.createElement('canvas')
sky.width = 4
sky.height = 512
const bg = sky.getContext('2d')!
const tex = new T.CanvasTexture(sky)
tex.colorSpace = T.SRGBColorSpace
function paintMood() {
  const g = bg.createLinearGradient(0, 0, 0, 512)
  if (prefs.envMood === 1) {
    // Golden Evening Kerala
    g.addColorStop(0, '#3a4d7a')
    g.addColorStop(0.5, '#f4a261')
    g.addColorStop(1, '#6b5344')
    sun.color.setHex(0xffc98f)
    sun.intensity = 2.0
    hemi.color.setHex(0xdcb4e8)
    hemi.groundColor.setHex(0x6b4f3d)
    hemi.intensity = 1.35
    scene.fog = new T.FogExp2(0xd8a88d, 0.0082)
  } else if (prefs.envMood === 2) {
    // Monsoon Mist Kerala
    g.addColorStop(0, '#4f6270')
    g.addColorStop(0.55, '#8ea3ad')
    g.addColorStop(1, '#4c6654')
    sun.color.setHex(0xdde9f2)
    sun.intensity = 1.35
    hemi.color.setHex(0xcbdbe6)
    hemi.groundColor.setHex(0x556b5e)
    hemi.intensity = 1.55
    scene.fog = new T.FogExp2(0x9cb1b8, 0.0125)
  } else {
    // Classic Sunny Kerala
    g.addColorStop(0, '#5bb2e3')
    g.addColorStop(0.54, '#fff1d5')
    g.addColorStop(1, '#88ad7b')
    sun.color.setHex(0xffefd3)
    sun.intensity = 2.23
    hemi.color.setHex(0xfffaff)
    hemi.groundColor.setHex(0xffe1cc)
    hemi.intensity = 1.72
    scene.fog = new T.FogExp2(0xe1eee6, 0.0065)
  }
  bg.fillStyle = g
  bg.fillRect(0, 0, 4, 512)
  tex.needsUpdate = true
}
paintMood()
scene.background = tex
let quality = 1,
  dpr = 1,
  frames = 0,
  mark = 0,
  water: T.Object3D | undefined,
  palms: T.Object3D | undefined
export let fps = 0
function size() {
  renderer.setPixelRatio(dpr)
  renderer.setSize(innerWidth, innerHeight, false)
  cam.aspect = innerWidth / innerHeight
  cam.updateProjectionMatrix()
}
let activePreset: Exclude<PresetName, 'Recommended'> = 'Balanced'
export function graphicsTelemetry() {
  return {
    recommended: deviceInfo.recommended,
    firstLaunchPreset: deviceInfo.firstLaunchPreset,
    activePreset,
    quality,
    dpr: Number(dpr.toFixed(2)),
    avgFps: governor.avgFps,
    p95Ms: Number(governor.p95Ms.toFixed(1)),
    low1Fps: governor.low1Fps,
    adaptiveStep: governor.adaptiveStep,
    workload: profiles[activePreset].workload,
    method: deviceInfo.method,
    webgl2: deviceInfo.webgl2,
    cores: deviceInfo.cores,
    memoryGb: deviceInfo.memoryGb,
  }
}
function resolvePreset(): Exclude<PresetName, 'Recommended'> {
  if (prefs.batterySaver) return 'Battery Saver'
  const norm = normalizePreset(prefs.quality)
  if (norm === 'Recommended') return deviceInfo.recommended
  if (norm in profiles) return norm as Exclude<PresetName, 'Recommended'>
  return deviceInfo.recommended
}
export const frameLimit = () => {
  const manual = [60, 30, 45, 0, 90][prefs.frameMode] ?? 0
  if (manual > 0) return manual
  const spec = profiles[activePreset]
  if (governor.adaptiveStep >= 2) return 30
  if (governor.adaptiveStep === 1) return Math.min(spec.targetFps, 45)
  return spec.targetFps
}
export function graphics() {
  governor.reset()
  activePreset = resolvePreset()
  const spec = profiles[activePreset]
  quality = spec.id
  const cap = mobile ? spec.dprCapMobile : spec.dprCapDesktop
  dpr = Math.min(Math.max(0.55, devicePixelRatio || 1), cap) * clamp(prefs.resolution, 0.5, 1.2)
  cam.far = spec.camFar
  paintMood()
  detailLevel()
  const wantShadows = spec.shadows && prefs.shadows && prefs.shadowLevel > 0
  renderer.shadowMap.enabled = wantShadows
  const useMip = prefs.textures && prefs.textureLevel > 0
  const aniso = useMip ? Math.min(spec.anisotropy, prefs.textureLevel === 2 ? spec.anisotropy : 2) : 1
  models.map?.scene.traverse((o) => {
    if (o instanceof T.Mesh && o.material.map) {
      const map = o.material.map
      map.anisotropy = aniso
      map.generateMipmaps = useMip
      map.minFilter = useMip ? T.LinearMipmapLinearFilter : T.LinearFilter
      map.needsUpdate = true
    }
  })
  sun.shadow.map?.dispose()
  sun.shadow.map = null
  const shSize =
    prefs.shadowLevel === 3 ? 2048 : prefs.shadowLevel === 2 ? spec.shadowSize || 1024 : 512
  sun.shadow.mapSize.setScalar(shSize)
  renderer.shadowMap.needsUpdate = true
  size()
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
const circle = new T.CircleGeometry(1, 24),
  shadow = new T.MeshBasicMaterial({ color: 0x1c1914, transparent: true, opacity: 0.28, depthWrite: false })
const wind = { value: 0 }
const steam = new T.InstancedMesh(
  new T.SphereGeometry(1, 6, 4),
  new T.MeshBasicMaterial({ transparent: true, color: 0xfff9ea, opacity: 0.12, depthWrite: false }),
  12,
)
const puff = new T.Object3D()
// The perimeter mesh is already batched. Share the original attributes and swap
// just its index buffer on low graphics, keeping terrain and mountain silhouettes.
let perimeter: T.Mesh | undefined, full: T.BufferGeometry | undefined, light: T.BufferGeometry | undefined
function detailLevel() {
  if (perimeter && full && light) perimeter.geometry = quality === 0 ? light : full
}
function effects(world: T.Object3D) {
  const rim = world.getObjectByName('Beyond_Bounds')
  if (rim instanceof T.Mesh && rim.geometry.index) {
    const g: T.BufferGeometry = rim.geometry
    const idx = g.index!
    // Original map generator emits 11 ground quads, 180 trees of 62 triangles,
    // then the mountain ring. Fall back to full detail if the topology changes.
    const ground = 11 * 6,
      tree = 62 * 3,
      treesEnd = ground + 180 * tree
    if (idx.count !== treesEnd + 76 * 10 * 9) return
    const keep: number[] = []
    for (let i = 0; i < idx.count; i++) {
      if (i < ground || i >= treesEnd || Math.floor((i - ground) / tree) % 3 === 0) keep.push(idx.getX(i))
    }
    perimeter = rim
    full = g
    light = new T.BufferGeometry()
    for (const [key, value] of Object.entries(g.attributes)) light.setAttribute(key, value)
    light.setIndex(keep)
    detailLevel()
  }
  world.add(steam)
  steam.visible = false
  world.traverse((o) => {
    if (!(o instanceof T.Mesh) || !['Coconut_Grove', 'Courtyard_Houses', 'Garden_Beds'].includes(o.name))
      return
    const cloth = o.name === 'Courtyard_Houses'
    const mat = (o.material = o.material.clone())
    mat.customProgramCacheKey = () => (cloth ? 'laundry' : 'leaves')
    mat.onBeforeCompile = (shader: T.WebGLProgramParametersWithUniforms) => {
      shader.uniforms.wind = wind
      shader.vertexShader =
        'uniform float wind;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n' +
            (cloth
              ? `
 if ((abs(position.x+13.)<2.42&&position.y>4.5&&position.y<5.59&&abs(position.z+22.)<.31) ||
 (abs(position.x-26.)<2.42&&position.y>4.55&&position.y<5.64&&abs(position.z+23.4)<.31) ||
 (abs(position.x-21.5)<2.42&&position.y>7.9&&position.y<9.0&&abs(position.z+46.2)<.31))
 transformed.z+=.115*sin(wind*2.2)*cos(position.x);
 `
              : 'transformed.x+=.09*smoothstep(4.,10.,position.y)*sin(wind*1.7)*cos(position.z);'),
        )
      if (!cloth)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
 float visibility=smoothstep(.3,2.2,length(vViewPosition));
 if(visibility<1. && fract(dot(floor(gl_FragCoord.xy),vec2(.754877,.56984)))>visibility)discard;
 #include <opaque_fragment>`,
        )
    }
  })
}
function weather(t: number, game: boolean) {
  const enabled = game && quality > 0 && prefs.environment
  wind.value = enabled ? t : 0
  steam.visible = enabled && Math.hypot(cam.position.x + 8, cam.position.z - 3.54) < 22
  if (!steam.visible) return
  for (let i = 0; i < 12; i++) {
    const f = (t * 0.64 + i / 12) % 1
    puff.position.set(-9.14 + (i % 4) * 0.39 + 0.12 * f * Math.sin(t + i), 1.52 + 0.72 * f, 3.54)
    puff.scale.set(0.06, 0.11, 0.06).multiplyScalar(Math.sin(f * Math.PI))
    puff.updateMatrix()
    steam.setMatrixAt(i, puff.matrix)
  }
  steam.instanceMatrix.needsUpdate = true
}
const items: T.Group[] = [],
  rings: T.Mesh[] = []
const gear = (w: number) => models[manifest.equipment[w]].scene.clone()
// A mobile connection can stall partway through the largest asset. Restart only
// that request, once, after 35 seconds without progress. Slow transfers can continue.
function mapBytes(url: string, retry = true): Promise<ArrayBuffer> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('GET', url)
    request.responseType = 'arraybuffer'
    let timer = window.setTimeout(() => request.abort(), 35000)
    request.onprogress = (event) => {
      clearTimeout(timer)
      timer = window.setTimeout(() => request.abort(), 35000)
      if ($('retry')) return
      const amount = event.lengthComputable
        ? Math.round(100 * event.loaded / event.total) + '%'
        : (event.loaded / 1048576).toFixed(1) + ' MB'
      $('status').textContent = 'Village map · ' + amount
    }
    request.onloadend = () => {
      clearTimeout(timer)
      if (request.status === 200 && request.response?.byteLength) resolve(request.response)
      else if (retry && !$('retry') && navigator.onLine && (!request.status || request.status >= 500)) {
        $('status').textContent = 'Retrying village map…'
        resolve(mapBytes(url, false))
      } else reject(Error('Village download interrupted'))
    }
    request.send()
  })
}

export async function init() {
  graphics()
  await loadAtlas()
  let i = 0
  const total = Object.keys(manifest.models).length
  await Promise.all(
    Object.entries(manifest.models).map(async ([key, url]) => {
      if (key === 'map_colliders')
        phys = await physics(new Uint8Array(await (await fetch(url)).arrayBuffer()))
      else if (key === 'map')
        models[key] = await loader.parseAsync(await mapBytes(url), T.LoaderUtils.extractUrlBase(url))
      else models[key] = await loader.loadAsync(url)
      if ($('retry')) return // A parallel asset failed. Preserve the Retry button.
      $('loadbar').style.width = (++i / total) * 100 + '%'
      $('status').textContent = i + ' / ' + total + '    ' + key.replaceAll('_', ' ').toUpperCase()
    }),
  )
  const world = models.map.scene
  effects(world)
  scene.add(world)
  water = world.getObjectByName('Water')
  palms = world.getObjectByName('Coconut_Grove')
  world.traverse((o) => {
    if (o instanceof T.Mesh) {
      if (o !== water && o !== palms) {
        o.updateMatrix()
        o.matrixAutoUpdate = false
      }
      o.receiveShadow = true
      o.castShadow = o !== water && o.name !== 'Beyond_Bounds'
      if (o.material.map) o.material.map.anisotropy = quality === 2 ? 4 : 1
    }
  })
  graphics()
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
        opacity: 0.85,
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
  const limit = quality && prefs.particles && prefs.effectsLevel > 0 ? Math.min(pool.length, profiles[activePreset].maxParticles) : 24
  const f = pool[cursor++ % limit],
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
    o.scale.set(0.014, 0.014, dist(a, to) * 0.5)
    f.v.setScalar(0)
  } else o.scale.setScalar(size)
  return f
}
export function effect(e: FX) {
  if (e.kind === 'heal') return
  const a = e.p
  if (e.kind === 'kill' && e.victim) {
    if (prefs.particles) burst(up(a, 0.85), 8, 0.92, 0.27)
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
    if (e.to) {
      const delta = sub(e.to, x)
      spark(x, e.w === 7 ? 0x77fff9 : 0xffeb74, 0.02, add(x, unit(delta), Math.min(6, Math.hypot(...delta))))
    }
    if (e.kind === 'fire' && e.w !== 5)
      burst(x, 8, [0.49, 0.36, 0.73, 0.76, 0.63, 0, 0, 0.56][e.w ?? 0], 0.086)
    if (e.to && e.impact) burst(e.to, 13, 0.32, 0.12)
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
  restore = new Map<T.Object3D, T.Quaternion>()
  equip = 0
  glow = 0
  packMaterials: T.Material[] = []
  fadePack(amount: number) {
    if (amount === 1 && !this.packMaterials.length) return
    if (!this.packMaterials.length)
      this.root.getObjectByName('JetpackSocket')?.traverse((child) => {
        if (child instanceof T.Mesh) {
          const mat = (child.material = child.material.clone())
          mat.transparent = true
          this.cleanup.push(() => mat.dispose())
          this.packMaterials.push(mat)
        }
      })
    for (const m of this.packMaterials) {
      m.opacity = amount
      m.depthWrite = amount > 0.95
    }
  }
  stale = 0
  cleanup: Array<() => void>
  constructor(
    public skin: number,
    public style: number[] = [],
  ) {
    const src = models[manifest.characters[skin]]
    this.root = clone(src.scene)
    this.cleanup = dress(this.root, skin, style, models)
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
      flame.center.set(0.5, 0.82)
      flame.visible = false
      nozzle.add(flame)
      this.jets.push(flame)
    }
    scene.add(this.root, this.shade)
    this.shade.rotation.x = -Math.PI / 2
    this.shade.scale.set(0.48, 0.31, 1)
    $('labels').append(this.label)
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
        ? vec(hand)
        : root.localToWorld(vec(l ? [0.19, 1.1, 0.49] : [-0.155, 1.17, 0.245]).multiplyScalar(this.scale))
    reach(root, l ? 'L' : 'R', dest)
    const dir = root
      .getWorldQuaternion(new T.Quaternion())
      .multiply(
        new T.Quaternion().setFromEuler(
          new T.Euler(-elevation + this.equip * 2, l ? 0.32 : w === 5 ? swing : az, 0, 'YXZ'),
        ),
      )
    this.weapon!.quaternion.copy(socket.getWorldQuaternion(new T.Quaternion()).invert().multiply(dir))
    if (!l && w !== 5) reach(root, 'L', pos(this.weapon!.getObjectByName('Support_L')!))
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
    if (!p.dead) {
      if (p.duck > 0.001) bendKnees(this.root, 0.31 * this.scale * p.duck, this.restore)
      const w = p.blocking ? 6 : act === 'melee' ? 5 : p.slots[p.slot].id
      const { d, pivot } = sight(phys, p, y, tilt)
      const near = me || dist(p.p, cam.position.toArray()) < 22
      const target = near
        ? trace(phys, s.players, p, p.bot ? up(p.p, 1.36) : pivot, d, guns[w].range + 2).end
        : add(pivot, d, 25)
      const b = barrel(p, w, target, y, tilt)
      const recoil =
        act === 'Shoot' ? Math.max(0, p.actionTime - 0.11) * [0.32, 0.22, 0.57, 0.55, 0.61, 0, 0, 0.28][w] : 0
      const impact = !me && p.hurtTick > 0 ? Math.max(0, 1 - (s.tick - p.hurtTick) / 5) : 0
      this.root.getObjectByName('Chest')!.rotateX(-tilt * 0.34 - 0.08 * impact)
      this.lower += ((p.reload ? 1 : 0) - this.lower) * (1 - Math.exp(-dt * 20))
      this.carry(w, b.el + recoil - this.lower * 0.52, 1.04 - p.actionTime * 5, y - b.az, b.hand)
    }
    if (this.weapon) this.weapon.visible = !p.dead
    this.shade.position.copy(this.root.position)
    this.shade.position.y += 0.035
    this.shade.visible = p.ground
    this.glow += ((p.flying ? 1 : 0) - this.glow) * (1 - Math.exp(-dt * 26))
    for (const jet of this.jets) {
      jet.visible = this.glow > 0.035
      if (!jet.visible) continue
      jet.material.opacity = this.glow
      jet.scale.set(0.24, 0.36 + 0.025 * Math.sin(this.mixer.time * 46), 1)
      const down = new T.Vector3(0, -1, 0)
        .transformDirection(jet.parent!.matrixWorld)
        .transformDirection(cam.matrixWorldInverse)
      jet.material.rotation = Math.atan2(down.x, -down.y)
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
    this.root.traverse((o) => {
      if (o instanceof T.SkinnedMesh) o.skeleton.dispose()
    })
    this.root.removeFromParent()
    this.shade.removeFromParent()
    this.label.remove()
  }
}
export const fitting = { active: false, style: [] as number[], zoom: 1, anim: 'Idle' }
const party = new Map<string, { actor: Actor; arrival: number; slot: number }>()
function clearParty() {
  for (const { actor } of party.values()) actor.dispose()
  party.clear()
}
function group(dt: number) {
  const roster = net.lobby!.members.filter((p) => p.connected)
  const members = roster.slice(0, 4)
  const me = roster.find((p) => p.id === net.room?.sessionId)
  if (me && !members.includes(me)) members[3] = me
  const spacing = Math.min(1.32, (innerWidth / innerHeight) * 0.74)
  for (const [id, item] of party)
    if (!members.some((p) => p.id === id)) {
      item.arrival -= dt * 3
      item.actor.root.scale.setScalar(Math.max(0, item.arrival))
      item.actor.label.hidden = true
      item.actor.shade.visible = false
      if (item.arrival <= 0) {
        item.actor.dispose()
        party.delete(id)
      }
    }
  members.forEach((p, i) => {
    let item = party.get(p.id)
    const x = (i - (members.length - 1) / 2) * spacing
    if (!item || item.actor.skin !== p.skin || String(item.actor.style) !== String(p.style)) {
      item?.actor.dispose()
      item = { actor: new Actor(p.skin, p.style), arrival: p.id === net.room?.sessionId ? 1 : 0, slot: x }
      party.set(p.id, item)
    }
    item.arrival = Math.min(1, item.arrival + dt * (quality ? 1.28 : 3))
    item.slot += (x - item.slot) * (1 - Math.exp(-7 * dt))
    const a = item.actor,
      travel = 1 - item.arrival
    a.root.scale.setScalar(Math.min(1, item.arrival * 4))
    a.root.position.set(item.slot + travel * 0.85, 0, -travel * 1.75 - Math.abs(item.slot) * 0.17)
    a.root.rotation.y = travel * -0.56 - item.slot * 0.1
    a.play(travel > 0.09 ? 'Walk' : 'Idle', dt, '', 2)
    a.carry(0, -0.32, 0, 1.05)
    a.shade.visible = true
    a.shade.position.copy(a.root.position)
    a.shade.position.y = 0.01
    a.label.className = 'partyTag'
    a.label.hidden = false
    const text = p.name + ' · ' + (p.id === net.lobby!.host ? 'Leader' : p.ready ? 'Ready' : 'Waiting')
    if (a.label.textContent !== text) a.label.textContent = text
    const v = a.root.position.clone()
    v.y = 1.99 + (i % 2) * 0.2
    v.project(cam)
    a.label.style.left = (v.x + 1) * 50 + '%'
    a.label.style.top = (1 - v.y) * 50 + '%'
  })
}
let hero: Actor | undefined
export function rotate(x: number) {
  rotation += x * 0.013
}
export function resetScene() {
  tags.clear()
  for (const d of dmgPool) {
    clearTimeout(d.timer)
    d.el.hidden = true
  }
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
  scene.background = null
  const lobby = document.body.dataset.screen === 'lobby' && net.lobby?.members.length
  if (!lobby && party.size) clearParty()
  if (lobby) {
    for (const o of [...items, ...rings]) o.visible = false
    hero?.dispose()
    hero = undefined
    cam.fov = 34
    cam.position.set(0, 1.72, 6.65)
    cam.lookAt(0, 0.94, 0)
    cam.setViewOffset(
      innerWidth,
      innerHeight,
      -0.195 * innerWidth,
      -0.078 * innerHeight,
      innerWidth,
      innerHeight,
    )
    cam.updateMatrixWorld()
    group(dt)
    return
  }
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
  const shift = mobile ? (detail ? -0.14 : 0) : detail ? -0.19 : 0
  cam.setViewOffset(
    innerWidth,
    innerHeight,
    innerWidth * shift,
    innerHeight * (gallery ? 0 : detail ? 0.06 : 0.002),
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
  if (party.size) clearParty()
  models.map.scene.visible = true
  scene.background = tex
  cam.clearViewOffset()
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
    a.stale += dt
    const skip = p !== me && dist(me.p, p.p) > (quality === 0 ? 20 : 40) && a.stale < 0.066 && a.anim
    if (!skip) {
      a.update(p, a.stale, p === me, s)
      a.stale = 0
    } else a.root.position.fromArray(p.p)
    if (p.flying) flyers.set('jet-' + p.id, p.p)
  }
  const viewYaw = yaw + orbit,
    viewPitch = clamp(pitch + orbitPitch, -1.38, 1.38)
  spatial(me.p, viewYaw, flyers, phys)
  const { eye, d, pivot } = sight(phys, me, viewYaw, viewPitch)
  const aim =
      me.aim &&
      !me.dead &&
      me.slots[me.slot].id !== 5 &&
      me.slots[me.slot].id !== 6 &&
      !me.blocking &&
      !(me.action === 'melee' && me.actionTime > 0),
    scoped = aim && me.slots[me.slot].id === 4,
    back = d.map((x) => -x)
  const zoom = 1 - Math.exp(-dt * 16)
  const desired = aim ? 1.62 : me.flying ? 3.72 : me.sprint ? 3.42 : 3.12
  const limit = phys.sweep(pivot, back, Math.max(desired, boom))
  boom = Math.min(limit, fresh ? desired : boom + (desired - boom) * zoom)
  cam.position.fromArray(add(pivot, back, boom))
  cam.rotation.set(
    viewPitch,
    -viewYaw,
    !prefs.reducedMotion && me.action === 'Shoot'
      ? Math.max(0, me.actionTime - 0.13) * prefs.shake * 0.13
      : 0,
    'YXZ',
  )
  const self = actors.get(me.id)!
  if (labLens.free) cam.position.copy(labLens.pos)
  self.root.visible = labLens.free || (boom > 0.79 && !scoped)
  self.fadePack(labLens.free ? 1 : clamp((boom - 0.75) / 0.75, 0, 1))
  const fov = scoped
    ? 25
    : aim
      ? [45, 48, 49, 43, 25, 61, 61, 46][me.slots[me.slot].id]
      : me.flying
        ? 69
        : me.sprint
          ? 66
          : 61
  cam.fov += (fov - cam.fov) * (fresh ? 1 : zoom)
  focus(Math.tan((cam.fov * Math.PI) / 360) / Math.tan((61 * Math.PI) / 360))
  const mode = scoped ? 'scope' : aim ? 'focus' : 'normal'
  if ($('hud').dataset.aim !== mode) $('hud').dataset.aim = mode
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
  if (contextLost) return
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
  if (quality && prefs.environment && !prefs.reducedMotion && water) water.position.y = 0.027 * Math.sin(t * 1.4)
  weather(t, !!s)
  if (s && me && (wire || balls || labLens.hit || labLens.collision)) debugView(s)
  else {
    if (wire) wire.visible = false
    if (balls) balls.visible = false
  }
  if (s && me) arena(s, me, dt, t)
  else menu(dt, t)
  renderer.render(scene, cam)
  if (s) governor.push(dt * 1000)
  frames++
  if (t - mark >= 2) {
    fps = Math.round(frames / (t - mark))
    const norm = normalizePreset(prefs.quality)
    if (s && norm === 'Recommended' && !prefs.batterySaver && frames > 4) {
      const cap = mobile ? profiles[activePreset].dprCapMobile : profiles[activePreset].dprCapDesktop
      const maxDpr = Math.min(devicePixelRatio || 1, cap) * clamp(prefs.resolution, 0.5, 1.2)
      const res = governor.evaluate(performance.now(), frameLimit(), dpr, 0.55, maxDpr)
      if (res.dropQuality) {
        quality = 0
        detailLevel()
        renderer.shadowMap.enabled = false
      } else if (res.restoreQuality && profiles[activePreset].shadows && prefs.shadows) {
        quality = profiles[activePreset].id
        detailLevel()
        renderer.shadowMap.enabled = true
      }
      if (res.nextDpr !== dpr) {
        dpr = res.nextDpr
        size()
      }
    } else if (s && (norm === 'High' || norm === 'Ultra') && !prefs.batterySaver && frames > 4) {
      governor.compute()
      const now = performance.now()
      if (now - lastSuggest > 90000 && governor.p95Ms > (1000 / frameLimit()) * 1.45 && governor.avgFps < frameLimit() * 0.72) {
        lastSuggest = now
        dispatchEvent(new CustomEvent('gfxsuggest'))
      }
    }
    mark = t
    frames = 0
  }
}

export function workload() {
  const { render, memory } = renderer.info
  return {
    calls: render.calls,
    triangles: render.triangles,
    geometries: memory.geometries,
    textures: memory.textures,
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
const dmgPool: { el: HTMLDivElement; timer: number }[] = []
let dmgCursor = 0
function getDmgNode() {
  if (dmgPool.length < 18) {
    const el = document.createElement('div')
    el.hidden = true
    $('labels').append(el)
    const entry = { el, timer: 0 }
    dmgPool.push(entry)
    return entry
  }
  return dmgPool[dmgCursor++ % dmgPool.length]
}
export function feedback(e: FX, local: string) {
  if (e.id !== local) return
  const heal = e.kind === 'heal'
  if (e.kind !== 'hit' && !heal) return
  if (!heal) tags.set(e.victim!, { until: performance.now() + 1900, hp: e.hp! })
  const head = e.parts?.includes('head')
  const entry = getDmgNode()
  const el = entry.el
  clearTimeout(entry.timer)
  const point = vec(up(e.p, 0.3)).project(cam)
  el.hidden = false
  el.className = 'damageNumber ' + (heal ? 'healing' : head ? 'critical' : '')
  el.textContent = (heal ? '+' : '') + e.amount + (head ? ' HEADSHOT' : '')
  el.style.left = heal ? '15vw' : clamp((1 + point.x) * 50 + 4 + (serial % 3) * 2, 4, 86) + 'vw'
  el.style.top = heal ? '17vh' : clamp((1 - point.y) * 50 + 4 * (serial++ % 3), 18, 87) + 'vh'
  // Restart CSS animation cleanly without creating/destroying DOM nodes.
  el.style.animation = 'none'
  void el.offsetWidth
  el.style.animation = ''
  entry.timer = window.setTimeout(() => (el.hidden = true), 850)
}
