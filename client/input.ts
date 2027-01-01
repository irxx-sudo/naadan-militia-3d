import { bindEvent, keyAction, simple, combined } from './layout'
import { empty, clamp } from '../shared/config'
import { AimAssistController, type AimDevice } from './assist'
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
  const el = $(id)
  el.style.marginLeft = ''
  el.style.marginTop = ''
}

let factor = 1,
  toggle = false

export function focus(level: number) {
  factor = level < 0.5 ? level * prefs.scopeGain : level < 0.99 ? level * prefs.focusGain : 1
}

function detectDevice(): AimDevice {
  if (mobile) return Math.min(innerWidth, innerHeight) >= 640 ? 'tablet' : 'touch'
  if (prefs.desktop === 2) return 'keyboard'
  if (prefs.desktop === 1) return 'trackpad'
  return 'mouse'
}

function steer(x: number, y: number) {
  assist.device = detectDevice()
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
const held = new Map<string, string>()

export function clear() {
  held.clear()
  toggle = false
  swipes.clear()
  outerAt = Infinity
  orbit = orbitPitch = turnX = turnY = 0
  thrust = false
  const stickEl = $('joystick')
  stickEl?.classList.remove('arming', 'active-stick')
  if (stickEl) recenter('joystick')
  factor = 1
  assist.reset()
  touches.clear()
  keys.clear()
  once.clear()
  jx = jz = 0
  joy = drag = -1
  const knob = $('knob')
  if (knob) knob.style.transform = ''
}

export function setupInput(live: () => boolean, action: (a: string) => void) {
  const canvas = $('view')
  const hud = $('hud')
  const press = (code: string) => {
    keys.add(code)
    once.add(code)
  }
  const lift = (code: string) => keys.delete(code)

  // Prevent unintended browser pinch-zoom, double-tap zoom and text selection
  // strictly during active gameplay on the canvas/HUD — never breaking menu/auth zoom.
  const blockGesture = (e: Event) => {
    if (live() || document.body.dataset.screen === 'chat') e.preventDefault()
  }
  canvas.addEventListener('touchstart', blockGesture, { passive: false })
  canvas.addEventListener('touchmove', blockGesture, { passive: false })
  hud.addEventListener('touchmove', blockGesture, { passive: false })
  canvas.addEventListener('gesturestart', blockGesture, { passive: false })
  canvas.addEventListener('gesturechange', blockGesture, { passive: false })
  canvas.addEventListener('gestureend', blockGesture, { passive: false })
  hud.addEventListener('gesturestart', blockGesture, { passive: false })
  hud.addEventListener('gesturechange', blockGesture, { passive: false })
  hud.addEventListener('dragstart', (e) => e.preventDefault())

  let lastTap = 0
  hud.addEventListener(
    'touchend',
    (e) => {
      if (!live()) return
      const now = performance.now()
      if (now - lastTap < 300 && (e.target as Element).closest('#view, #touch')) e.preventDefault()
      lastTap = now
    },
    { passive: false },
  )

  if (
    prefs.gyro &&
    mobile &&
    'DeviceOrientationEvent' in window &&
    !(DeviceOrientationEvent as any).requestPermission
  )
    enableTilt()

  onkeydown = (e) => {
    if (document.querySelector('dialog[open]')) return
    if (e.target instanceof HTMLElement && e.target.closest('input,textarea,select,[contenteditable]')) return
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
    else {
      held.set(e.code, key)
      press(key)
    }
  }

  onkeyup = (e) => {
    if (document.querySelector('dialog[open]')) return
    const key = keyAction(e.code)
    if (key === 'KeyG') orbit = orbitPitch = 0
    held.delete(e.code)
    if (![...held.values()].includes(key) && ![...touches.values()].includes(key)) lift(key)
    if (key === 'Tab') action('hideScores')
    if (key === 'KeyQ') action('releaseChat')
  }

  // Clear stuck inputs on blur, tab switch, orientation change or page hide.
  onblur = () => {
    clear()
    action('blur')
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clear()
  })
  window.addEventListener('orientationchange', () => {
    clear()
    setTimeout(() => window.dispatchEvent(new Event('resize')), 120)
  })
  window.addEventListener('pagehide', clear)
  document.addEventListener('pointerlockchange', () => {
    if (!document.pointerLockElement) {
      lift('aim')
      lift('fire')
      if (live() && document.hasFocus()) action('pause')
    }
  })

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
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  hud.addEventListener('contextmenu', (e) => e.preventDefault())

  canvas.onpointerdown = (e) => {
    if (!live()) return
    if (e.pointerType === 'mouse') {
      if (prefs.desktop !== 2 && !document.pointerLockElement) canvas.requestPointerLock?.()?.catch(() => {})
    } else if (drag < 0 && (prefs.leftHand ? e.clientX < innerWidth * 0.68 : e.clientX > innerWidth * 0.32)) {
      e.preventDefault()
      drag = e.pointerId
      lastX = e.clientX
      lastY = e.clientY
      try {
        canvas.setPointerCapture(e.pointerId)
      } catch {}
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
      steer((e.clientX - lastX) * 0.0052 * prefs.touch, -(e.clientY - lastY) * 0.0052 * prefs.touchY)
      lastX = e.clientX
      lastY = e.clientY
    } else if (e.pointerId === joy) stick(e)
    else {
      const point = swipes.get(e.pointerId)
      if (!point) return
      const x = (e.clientX - point[0]) * 0.0052 * prefs.touch,
        y = (point[1] - e.clientY) * 0.0052 * prefs.touchY
      if (touches.get(e.pointerId) === 'orbit') {
        orbit += x
        orbitPitch = clamp(orbitPitch + y, -1, 1)
      } else steer(x, y)
      point[0] = e.clientX
      point[1] = e.clientY
    }
  }

  function stick(e: PointerEvent) {
    const stickEl = $('joystick')
    const b = stickEl.getBoundingClientRect(),
      x = ((e.clientX - b.x) * 2) / b.width - 1,
      y = 1 - ((e.clientY - b.y) * 2) / b.height
    const r = Math.hypot(x, y),
      power = clamp(((r - prefs.deadzone) / (1 - prefs.deadzone)) * prefs.stickGain, 0, 1)
    // Partial drag walks smoothly, full drag runs smoothly.
    const speed = power < 0.52 ? power * 0.84 : 0.4368 + (power - 0.52) * 1.17333
    jx = (x * speed) / (r || 1)
    jz = (y * speed) / (r || 1)
    // Deliberate upward extension arms jetpack without accidental flight while walking forward.
    const outer = combined() && y > 1.24 && Math.abs(x) < y * 0.62
    if (!outer) outerAt = Infinity
    else if (!isFinite(outerAt)) outerAt = performance.now()
    if (r < 0.45) thrust = false
    stickEl.classList.toggle('arming', outer)
    stickEl.classList.add('active-stick')
    $('knob').style.transform = 'translate(' + jx * b.width * 0.32 + 'px,' + -jz * b.height * 0.32 + 'px)'
  }

  $('joystick').onpointerdown = (e) => {
    if (!live() || joy >= 0) return
    e.preventDefault()
    joy = e.pointerId
    const el = $('joystick')
    try {
      el.setPointerCapture(joy)
    } catch {}
    if (prefs.floating) {
      const b = el.getBoundingClientRect()
      const dx = clamp(e.clientX - b.x - b.width / 2, -innerWidth * 0.12, innerWidth * 0.12)
      const dy = clamp(e.clientY - b.y - b.height / 2, -innerHeight * 0.12, innerHeight * 0.12)
      el.style.marginLeft = dx + 'px'
      el.style.marginTop = dy + 'px'
    }
    stick(e)
  }

  function release(e: PointerEvent) {
    const key = touches.get(e.pointerId)
    touches.delete(e.pointerId)
    if (key && ![...touches.values()].includes(key)) {
      if (key === 'KeyG') orbit = orbitPitch = 0
      if (![...held.values()].includes(key) && ![...touches.values()].includes(key)) lift(key)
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
      $('joystick').classList.remove('arming', 'active-stick')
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
      e.preventDefault()
      if (b.dataset.key === 'aim') {
        toggle = !toggle
        return
      }
      if (b.dataset.key === 'KeyV') {
        shoulder *= -1
        return
      }
      if (['fire', 'orbit'].includes(b.dataset.key!)) swipes.set(e.pointerId, [e.clientX, e.clientY])
      touches.set(e.pointerId, b.dataset.key!)
      try {
        b.setPointerCapture(e.pointerId)
      } catch {}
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
  if (performance.now() - outerAt >= 300) thrust = true
  const u = {
    ...empty(),
    seq,
    x: clamp(jx + Number(down('KeyD')) - Number(down('KeyA')), -1, 1),
    z: clamp(jz + Number(down('KeyW')) - Number(down('KeyS')), -1, 1),
    yaw,
    pitch,
    fire: down('fire') || down('KeyF'),
    aim: down('guard') || toggle || down('aim') || down('KeyZ'),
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

let tilt = false
export async function enableTilt() {
  try {
    const ask = (DeviceOrientationEvent as any).requestPermission
    if (ask && (await ask.call(DeviceOrientationEvent)) !== 'granted') throw Error()
    if (tilt) return
    tilt = true
    let x = 0,
      y = 0,
      time = -Infinity
    window.addEventListener('deviceorientation', (e) => {
      if (
        !prefs.gyro ||
        document.hidden ||
        document.body.dataset.screen !== 'play' ||
        e.beta == null ||
        e.gamma == null
      ) {
        time = -Infinity
        return
      }
      const sign = screen.orientation?.angle === 270 ? -1 : 1
      if (e.timeStamp - time < 150)
        steer(sign * clamp(e.beta - x, -4, 4) * 0.009, sign * clamp(e.gamma - y, -4, 4) * 0.009)
      x = e.beta
      y = e.gamma
      time = e.timeStamp
    })
  } catch {
    prefs.gyro = false
    $('note').textContent = 'Tilt permission unavailable'
  }
}
