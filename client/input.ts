import { bindEvent, keyAction, simple, combined } from './layout'
import { empty, clamp } from '../shared/config'
import { AimAssistController } from './assist'
import { mobile, prefs, $ } from './settings'
export const assist = new AimAssistController()
let outerAt = Infinity,
  thrust = false,
  turnX = 0,
  turnY = 0,
  shoulder = 1
const swipes = new Map<number, [number, number]>()
export let orbit = 0,
  orbitPitch = 0
function recenter(id: string) {
  $(id).style.margin = ''
}
let factor = 1,
  toggle = false
export function focus(level: number) {
  factor = level < 0.99 ? level * prefs.focusGain : level
}
function steer(x: number, y: number) {
  const scale = factor * assist.sensitivity(x, y)
  look(yaw + x * scale, pitch + y * scale)
}
export let yaw = 0,
  pitch = -0.09
export function look(y: number, p: number) {
  yaw = Math.atan2(Math.sin(y), Math.cos(y))
  pitch = clamp(p, -1.35, 1.35)
}
const touches = new Map<number, string>()
let keys = new Set<string>(),
  once = new Set<string>(),
  jx = 0,
  jz = 0,
  joy = -1,
  drag = -1,
  lastX = 0,
  lastY = 0
export function clear() {
  toggle = false
  swipes.clear()
  outerAt = Infinity
  orbit = orbitPitch = turnX = turnY = 0
  thrust = false
  $('joystick').classList.remove('arming')
  $('shoot').classList.remove('firing')
  recenter('joystick')

  factor = 1
  assist.reset()
  touches.clear()
  keys.clear()
  once.clear()
  jx = jz = 0
  joy = drag = -1
  $('knob').style.transform = ''
}
export function setupInput(live: () => boolean, action: (a: string) => void) {
  const canvas = $('view')
  const press = (code: string) => {
    keys.add(code)
    once.add(code)
  }
  const lift = (code: string) => keys.delete(code)
  onkeydown = (e) => {
    if (bindEvent(e, action)) return
    const key = keyAction(e.code)
    if (!key || (mobile && (key === 'KeyZ' || key === 'ShiftRight')) || e.ctrlKey || e.metaKey || e.altKey)
      return
    if (!live()) {
      if (e.repeat) return
      if (key === 'Escape') {
        e.preventDefault()
        action('pause')
      } else if (
        document.body.dataset.screen === 'chat' &&
        ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Enter'].includes(key)
      ) {
        e.preventDefault()
        const options = [...document.querySelectorAll<SVGGElement>('#ui .wheel [data-act^="say-"]')]
        const i = options.findIndex((o) => o.classList.contains('chosen'))
        if (key === 'Enter') {
          if (document.activeElement?.closest('.comms button'))
            (document.activeElement as HTMLElement).click()
          else action(options[Math.max(0, i)].dataset.act!)
        } else {
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
          const step = key === 'ArrowLeft' || key === 'ArrowUp' ? -1 : 1
          options.forEach((o, j) =>
            o.classList.toggle('chosen', j === (i < 0 ? (step === 1 ? 0 : 5) : (i + step + 6) % 6)),
          )
        }
      }
      return
    }
    e.preventDefault()
    if (e.repeat) return
    if (key === 'Escape') action('pause')
    else if (key === 'KeyQ') action('chat')
    else if (key === 'Tab') action('scores')
    else if (key === 'ShiftRight') toggle = !toggle
    else if (key === 'KeyV') shoulder *= -1
    else press(key)
  }
  onkeyup = (e) => {
    const key = keyAction(e.code)
    if (key === 'KeyG') orbit = orbitPitch = 0
    lift(key)
    if (key === 'Tab') action('hideScores')
    if (key === 'KeyQ') action('releaseChat')
  }
  onblur = () => {
    clear()
    action('blur')
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clear()
  })
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement) {
      lift('aim')
      lift('fire')
      // Chrome can consume Escape while releasing pointer lock.
      if (live() && document.hasFocus()) action('pause')
    }
  })
  window.addEventListener('pagehide', clear)
  // Mouse button chords emit only one pointerdown/up pair.
  canvas.addEventListener('mousedown', (e) => {
    if (
      live() &&
      prefs.desktop !== 2 &&
      (prefs.desktop !== 1 || document.pointerLockElement || e.button === 2) &&
      [0, 2].includes(e.button)
    )
      press(e.button === 2 ? 'aim' : 'fire')
  })
  window.addEventListener('mouseup', (e) => lift(e.button === 2 ? 'aim' : 'fire'))
  oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    if (!live()) return
    if (e.pointerType === 'mouse') {
      if (prefs.desktop !== 2 && !document.pointerLockElement) canvas.requestPointerLock?.()?.catch(() => {})
    } else if (drag < 0 && (prefs.leftHand ? e.clientX < innerWidth * 0.66 : e.clientX > innerWidth * 0.34)) {
      drag = e.pointerId
      lastX = e.clientX
      lastY = e.clientY
      canvas.setPointerCapture(e.pointerId)
    }
  }
  onpointermove = (e) => {
    if (!live()) return
    if (
      e.pointerType === 'mouse' &&
      prefs.desktop !== 2 &&
      (document.pointerLockElement || e.buttons || (e.target === canvas && !canvas.requestPointerLock))
    ) {
      if (keys.has('KeyG')) {
        orbit += e.movementX * 0.005
        orbitPitch = clamp(orbitPitch - e.movementY * 0.005, -1, 1)
        return
      }
      steer(e.movementX * 0.0025 * prefs.mouse, -e.movementY * 0.0025 * prefs.vertical)
    } else if (e.pointerId === drag) {
      steer((e.clientX - lastX) * 0.005 * prefs.touch, -(e.clientY - lastY) * 0.005 * prefs.touchY)
      lastX = e.clientX
      lastY = e.clientY
    } else if (e.pointerId === joy) stick(e)
    else {
      const point = swipes.get(e.pointerId)
      if (!point) return
      const x = (e.clientX - point[0]) * 0.005 * prefs.touch,
        y = (point[1] - e.clientY) * 0.005 * prefs.touchY
      if (touches.get(e.pointerId) === 'orbit') {
        orbit += x
        orbitPitch = clamp(orbitPitch + y, -1, 1)
      } else steer(x, y)
      point[0] = e.clientX
      point[1] = e.clientY
    }
  }
  function stick(e: PointerEvent) {
    const b = $('joystick').getBoundingClientRect(),
      x = ((e.clientX - b.x) * 2) / b.width - 1,
      y = 1 - ((e.clientY - b.y) * 2) / b.height
    const r = Math.hypot(x, y),
      power = clamp(((r - prefs.deadzone) / (1 - prefs.deadzone)) * prefs.stickGain, 0, 1)
    const speed = power < 0.52 ? power * 0.84 : 0.4368 + (power - 0.52) * 1.17333
    jx = (x * speed) / (r || 1)
    jz = (y * speed) / (r || 1)
    const outer = combined() && y > 1.28 && Math.abs(x) < y * 0.56
    if (!outer) outerAt = Infinity
    else if (!isFinite(outerAt)) outerAt = performance.now()
    if (r < 0.45) thrust = false
    $('joystick').classList.toggle('arming', outer)
    $('knob').style.transform = 'translate(' + jx * b.width * 0.32 + 'px,' + -jz * b.height * 0.32 + 'px)'
  }
  $('joystick').onpointerdown = (e) => {
    if (!live() || joy >= 0) return
    joy = e.pointerId
    const el = $('joystick')
    el.setPointerCapture(joy)
    if (prefs.floating) {
      const b = el.getBoundingClientRect()
      el.style.marginLeft = e.clientX - b.x - b.width / 2 + 'px'
      el.style.marginTop = e.clientY - b.y - b.height / 2 + 'px'
    }
    stick(e)
  }
  function release(e: PointerEvent) {
    const key = touches.get(e.pointerId)
    touches.delete(e.pointerId)
    if (key && ![...touches.values()].includes(key)) {
      if (key === 'KeyG') orbit = orbitPitch = 0
      if (key === 'fire') $('shoot').classList.remove('firing')
      lift(key)
      if (e.type === 'pointercancel') once.delete(key)
    }
    swipes.delete(e.pointerId)
    if (key === 'orbit') orbit = orbitPitch = 0
    if (e.pointerId === joy) {
      outerAt = Infinity
      thrust = false
      recenter('joystick')
      joy = -1
      jx = jz = 0
      $('joystick').classList.remove('arming')
      $('knob').style.transform = ''
    }
    if (e.pointerId === drag) drag = -1
    if (e.pointerType === 'mouse' && e.type === 'pointercancel') {
      lift('fire')
      lift('aim')
    }
  }
  onpointerup = onpointercancel = release
  document.addEventListener('lostpointercapture', release)
  document.querySelectorAll<HTMLElement>('[data-key]').forEach((b) => {
    b.onpointerdown = (e) => {
      if (!live()) return
      if (b.dataset.key === 'aim') {
        toggle = !toggle
        return
      }
      if (b.dataset.key === 'KeyV') {
        shoulder *= -1
        return
      }
      if (['fire', 'orbit'].includes(b.dataset.key!)) swipes.set(e.pointerId, [e.clientX, e.clientY])
      if (b.dataset.key === 'fire') $('shoot').classList.add('firing')
      touches.set(e.pointerId, b.dataset.key!)
      b.setPointerCapture(e.pointerId)
      press(b.dataset.key!)
    }
  })
}
export function controls(seq: number, current: number) {
  const down = (k: string) => keys.has(k) || once.has(k)
  const horizontal = +down('ArrowRight') - +down('ArrowLeft'),
    vertical = +down('ArrowUp') - +down('ArrowDown')
  turnX = horizontal ? turnX * 0.62 + horizontal * 0.38 : 0
  turnY = vertical ? turnY * 0.62 + vertical * 0.38 : 0
  steer(turnX * 0.061 * prefs.keys, turnY * 0.042 * prefs.keys)
  if (performance.now() - outerAt >= 360) thrust = true
  const u = {
    ...empty(),
    seq,
    x: clamp(jx + Number(down('KeyD')) - Number(down('KeyA')), -1, 1),
    z: clamp(jz + Number(down('KeyW')) - Number(down('KeyS')), -1, 1),
    yaw,
    pitch,
    fire: down('fire') || down('KeyF'),
    aim: toggle || down('aim') || down('KeyZ'),
    shoulder,
    crouch: down('KeyC'),
    sprint: down('ShiftLeft') || Math.hypot(jx, jz) > 0.92,
    use: down('KeyE'),
    manualSupply: simple() && !prefs.autoSupply,
    melee: down('KeyX'),
    jump: once.has('KeyJ'),
    reload: once.has('KeyR'),
    fly: thrust || down('Space'),
    slot: down('Digit1') ? 0 : down('Digit2') ? 1 : once.has('swap') ? 1 - current : -1,
  }
  once.clear()
  return u
}
