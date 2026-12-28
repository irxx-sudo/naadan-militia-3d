import { footsteps, type Surface } from './steps'
import { up, dist, sub, unit } from '../shared/config'
import type { Physics } from '../shared/physics'
import { shots } from './shots'
import { volume, prefs } from './settings'
import { V, manifest } from '../shared/config'
import lines from '../shared/dialogues.json'
import sounds from '../shared/sfx.json'
type Bus = keyof typeof volume
const ctx = new AudioContext(),
  lim = ctx.createDynamicsCompressor(),
  buses = {} as Record<Bus, GainNode>
lim.threshold.value = -9
lim.ratio.value = 10
lim.connect(ctx.destination)
for (const k of Object.keys(volume) as Bus[]) {
  buses[k] = ctx.createGain()
  buses[k].connect(k === 'master' ? lim : buses.master)
}
const active = new Map<string, { node: AudioBufferSourceNode; pan?: PannerNode }>(),
  buffers = new Map<string, AudioBuffer>()
let floor: Surface = 'soil',
  space: Physics | undefined,
  listener: V = [0, 0, 0]
let soles = new Map<string, AudioBuffer>()
const lastVariant = new Map<string, number>()
export function contact(surface: Surface, p: V, local: boolean, strength: number, landing = false) {
  if (local) floor = surface
  const index = ((lastVariant.get(surface) ?? 0) + 1 + Math.floor(Math.random() * 3)) % 4
  lastVariant.set(surface, index)
  sound(
    surface + index,
    local ? undefined : p,
    'steps',
    (local ? 0.45 : 0.9) * strength * (0.87 + Math.random() * 0.2),
    '',
    (landing ? 0.77 : 1) * (0.94 + Math.random() * 0.12),
  )
}
let playing = false,
  started = false,
  n = 0
const tracks = (['menu', 'match'] as const).map((k) => {
  const a = new Audio()
  a.preload = 'none'
  a.loop = true
  a.src = manifest.bgm[k]
  ctx.createMediaElementSource(a).connect(buses[k])
  return a
})
export function levels(fade = 0.04) {
  for (const k of Object.keys(volume) as Bus[])
    buses[k].gain.setTargetAtTime(
      (k === 'menu' && playing) || (k === 'match' && !playing) ? 0 : prefs[k],
      ctx.currentTime,
      fade,
    )
}
export function music(inGame: boolean) {
  playing = inGame
  if (!started) return
  tracks[+!playing].pause()
  levels(0.12)
  tracks[+playing].play().catch(() => {})
  if (!playing) {
    for (const a of active.values()) a.node.stop()
    active.clear()
  }
}
export function unlock() {
  ctx.resume().catch(() => {})
  if (started) {
    if (tracks[+playing].paused) tracks[+playing].play().catch(() => {})
    return
  }
  started = true
  soles = footsteps(ctx)
  buses.menu.gain.value = 0
  buses.match.gain.value = 0
  music(playing)
  for (const [id, buf] of shots(ctx)) buffers.set(id, buf)
  const sources = [
    ...Object.entries(sounds)
      .filter(([id]) => !buffers.has(id))
      .map(([id, s]) => [id, s.url]),
    ...lines.filter((d) => d.id).map((d) => [d.id!, d.url.normalize('NFC')]),
  ]
  for (const [id, url] of sources)
    fetch(url)
      .then((r) => r.arrayBuffer())
      .then((b) => ctx.decodeAudioData(b))
      .then((b) => buffers.set(id, b))
      .catch(() => console.warn('Unavailable', url))
}
export function audioInfo() {
  return {
    surface: floor,
    active: active.size,
    variants: soles.size,
    sources: buffers.size,
    voice: active.has('talk'),
    mode: playing ? 'match' : 'menu',
    started: !tracks[+playing].paused,
    state: ctx.state,
  }
}
export function stopCue(id: string) {
  const cue = active.get(id)
  if (cue) {
    cue.node.stop()
    active.delete(id)
  }
}
export function sound(key: string, p?: V, bus: Bus = 'combat', level = 0.65, loop = '', rate = 1, cue = '') {
  const buf = buffers.get(key) ?? soles.get(key)
  if (!buf) return
  const prev = active.get(loop)
  if (prev) {
    if (p) prev.pan?.setPosition(p[0], p[1], p[2])
    return
  }
  if (
    p &&
    !loop &&
    Math.hypot(
      p[0] - ctx.listener.positionX.value,
      p[1] - ctx.listener.positionY.value,
      p[2] - ctx.listener.positionZ.value,
    ) > (bus === 'steps' ? 26 : 68)
  )
    return
  if (active.size >= (bus === 'steps' ? 18 : 25) && bus !== 'voice') return
  if (bus === 'voice') active.get('talk')?.node.stop()
  const node = ctx.createBufferSource(),
    gain = ctx.createGain()
  node.buffer = buf
  node.loop = !!loop
  node.playbackRate.value = rate
  if (cue.startsWith('gun-')) {
    node.playbackRate.value *= 0.966 + Math.random() * 0.068
    const old = active.get(cue)
    if (old) {
      // Preserve one previous tail so rapid automatic fire never cuts at a nonzero sample.
      stopCue(cue + '-tail')
      active.set(cue + '-tail', old)
    }
  } else if (cue) stopCue(cue)
  const id = cue || loop || (bus === 'voice' ? 'talk' : String(++n))
  let pan: PannerNode | undefined
  if (p) {
    pan = ctx.createPanner()
    pan.panningModel = 'equalpower'
    if (space && !loop && bus !== 'ambient') {
      const goal = up(p, 0.18),
        len = dist(goal, listener)
      if (len > 3 && space.ray(listener, unit(sub(goal, listener)), len) < len - 0.16) level *= 0.37
    }
    pan.refDistance = bus === 'steps' ? 5 : 3.6
    pan.rolloffFactor = 1.3
    pan.setPosition(p[0], p[1], p[2])
    node.connect(pan).connect(gain)
  } else node.connect(gain)
  gain.gain.value = level
  gain.connect(buses[bus])
  active.set(id, { node, pan })
  node.onended = () => {
    if (active.get(id)?.node === node) active.delete(id)
    if (active.get(id + '-tail')?.node === node) active.delete(id + '-tail')
    node.disconnect()
    gain.disconnect()
    pan?.disconnect()
  }
  node.start()
}
export function spatial(a: V, yaw: number, flyers: Map<string, V>, world: Physics) {
  if (!started || !playing) return
  space = world
  listener = up(a, 1.35)
  ctx.listener.setPosition(a[0], listener[1], a[2])
  ctx.listener.setOrientation(Math.sin(yaw), 0, -Math.cos(yaw), 0, 1, 0)
  for (const [id, item] of active) if (id.startsWith('jet-') && !flyers.has(id)) stopCue(id)
  for (const [id, p] of flyers) sound('jet', p, 'combat', 0.35, id)
  sound('engine', [42, 1, 17], 'ambient', 0.6, 'bus', 0.68)
  sound('wind', [-11, 4, 0], 'ambient', 0.75, 'trees')
  for (let z = -35; z <= 45; z += 40) sound('water', [-40, 0, z], 'ambient', 0.5, 'water' + z)
}
