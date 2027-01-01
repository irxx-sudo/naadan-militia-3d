import { $, prefs, save, mobile } from './settings'

export const bindings: Record<string, string> = {
  KeyW: 'Forward',
  KeyS: 'Back',
  KeyA: 'Left',
  KeyD: 'Right',
  ArrowLeft: 'Look left',
  ArrowRight: 'Look right',
  ArrowUp: 'Look up',
  ArrowDown: 'Look down',
  Enter: 'Chat select',
  Space: 'Jetpack',
  KeyJ: 'Jump',
  guard: 'Shield (when equipped)',
  swap: 'Switch weapon',
  KeyG: 'Free look',
  KeyV: 'Shoulder',
  ShiftLeft: 'Sprint',
  ShiftRight: 'Toggle aim',
  KeyC: 'Crouch',
  KeyZ: 'Hold aim',
  KeyR: 'Reload',
  Digit1: 'Primary',
  Digit2: 'Secondary',
  KeyX: 'Melee',
  KeyF: 'Fire',
  KeyE: 'Take',
  KeyQ: 'Chat',
  Tab: 'Scores',
  Escape: 'Pause',
}
const primary: Record<string, string> = {
  KeyJ: 'KeyB',
  KeyG: 'KeyN',
  KeyZ: 'KeyK',
  KeyR: 'KeyL',
  KeyE: 'KeyU',
  swap: 'KeyI',
  Digit1: 'Digit8',
  Digit2: 'Digit9',
  KeyX: 'KeyH',
  guard: 'KeyO',
  KeyQ: 'KeyM',
}
const secondary: Record<string, string> = {
  KeyF: 'KeyJ',
  KeyZ: 'KeyZ',
  KeyR: 'KeyR',
  KeyE: 'KeyE',
  Digit1: 'Digit1',
  Digit2: 'Digit2',
  KeyX: 'KeyX',
  KeyQ: 'KeyQ',
  KeyG: 'KeyG',
}
const slots = Object.keys(bindings).flatMap((k) => [k, 'alt_' + k])

function codeFor(k: string) {
  const alt = k.startsWith('alt_')
  return (
    prefs.bindings[k] ??
    (alt
      ? secondary[k.slice(4)] || ''
      : (primary[k] ?? (k.startsWith('Arrow') && prefs.desktop !== 2 ? '' : k)))
  )
}
export function keyName(key: string) {
  return (codeFor(key) || '—').replace(/^(Key|Digit)/, '')
}
export function keyAction(code: string) {
  if (document.body.dataset.screen === 'chat' && code.startsWith('Arrow')) return code
  return slots.find((k) => codeFor(k) === code)?.replace(/^alt_/, '') ?? ''
}

let capture = ''
export function mapping() {
  capture = ''
  return (
    '<div class="keylist">' +
    Object.entries(bindings)
      .map(
        ([k, label]) =>
          '<button data-act="bind-' +
          k +
          '">' +
          label +
          ' <b>' +
          keyName(k) +
          '</b></button><button data-act="bind-alt_' +
          k +
          '">Alternate <b>' +
          keyName('alt_' + k) +
          '</b></button>',
      )
      .join('') +
    '</div><button data-act="defaults">Reset keys</button>'
  )
}
export function remap(key: string) {
  if (capture) document.querySelector('[data-act="bind-' + capture + '"] b')!.textContent = keyName(capture)
  capture = key
  document.querySelector('[data-act="bind-' + key + '"] b')!.textContent = 'Press key'
}
export function bindEvent(e: KeyboardEvent, action: (a: string) => void) {
  if (!capture) return false
  e.preventDefault()
  if (!e.code || e.repeat) return true
  if (e.code === 'Escape' && capture !== 'Escape') {
    capture = ''
    action('mapping')
    return true
  }
  if (e.code === 'Backspace' && capture.startsWith('alt_')) {
    prefs.bindings[capture] = ''
    save()
    action('mapping')
    return true
  }
  if (slots.some((k) => k !== capture && codeFor(k) === e.code)) {
    document.querySelector('[data-act="bind-' + capture + '"] b')!.textContent = 'Already used'
    return true
  }
  prefs.bindings[capture] = e.code
  save()
  action('mapping')
  return true
}

export const simple = () => mobile && prefs.touchMode === 0
export const combined = () => simple() || (mobile && prefs.touchMode === 1 && prefs.dualJet)

const ids = [
  'joystick',
  'shoulder',
  'crouch',
  'orbit',
  'shoot',
  'jet',
  'jump',
  'reload',
  'aim',
  'stab',
  'use',
  'chat',
  'weapon',
  'pause',
]
let current = 'joystick'
function slot(id: string) {
  const k = prefs.touchMode + '-' + id
  return (
    prefs.layout[k] ??
    (prefs.layout[k] = {
      scale: 1,
      alpha: 1,
      off: ['orbit', 'crouch', 'jump'].includes(id) && prefs.touchMode === 0,
    })
  )
}

export function layout() {
  const edit = document.body.dataset.screen === 'layout'
  document.body.classList.toggle('touch', mobile || edit)
  document.body.classList.toggle('simple', (mobile || edit) && prefs.touchMode === 0)
  document.body.classList.toggle('four', (mobile || edit) && prefs.touchMode === 2)
  document.body.classList.toggle('dualJet', combined())
  document.body.classList.toggle('leftFire', !!prefs.leftFire)
  if (!mobile && !edit) {
    for (const id of ids) {
      const el = $(id)
      el.style.translate =
        el.style.left =
        el.style.right =
        el.style.top =
        el.style.bottom =
        el.style.scale =
        el.style.opacity =
          ''
      el.classList.remove('editing', 'off')
    }
    return
  }
  const safe = $('safe').getBoundingClientRect()
  for (const id of ids) {
    const el = $(id),
      item = slot(id)
    el.style.translate = el.style.left = el.style.right = el.style.top = el.style.bottom = ''
    el.style.scale = String(item.scale)
    el.style.opacity = String(item.alpha)
    el.classList.toggle(
      'off',
      item.off &&
        !edit &&
        (['orbit', 'crouch', 'jump'].includes(id) || !document.body.classList.contains('inLesson')),
    )
    el.classList.toggle('editing', edit && id === current)
    const hidden = el.hidden
    if (hidden) el.hidden = false
    const b = el.getBoundingClientRect()
    if (hidden) el.hidden = true
    if (!b.width) continue
    const x = item.x ?? (b.x + b.width / 2) / innerWidth,
      y = item.y ?? (b.y + b.height / 2) / innerHeight
    el.style.translate = '-50% -50%'
    el.style.left =
      Math.max(
        safe.left + b.width / 2,
        Math.min(safe.right - b.width / 2, innerWidth * (prefs.leftHand ? 1 - x : x)),
      ) + 'px'
    el.style.top =
      Math.max(safe.top + b.height / 2, Math.min(safe.bottom - b.height / 2, innerHeight * y)) + 'px'
    el.style.right = el.style.bottom = 'auto'
  }
}

export function editor() {
  const t = slot(current)
  const presets = ['2-Finger', '3-Finger', '4-Finger']
  return `<section class="hud-customizer">
    <div class="hc-top">
      <div class="hc-title">HUD Customizer · <b>${current}</b></div>
      <div class="hc-presets">
        ${presets
          .map(
            (name, i) =>
              `<button data-act="preset-${i}" class="${prefs.touchMode === i ? 'active' : ''}">${name}</button>`,
          )
          .join('')}
        <button data-act="toggleLeftHand" class="${prefs.leftHand ? 'active' : ''}">Left-Handed</button>
      </div>
      <div class="hc-actions">
        <button data-act="restore">Reset</button>
        <button data-act="cancelLayout">Cancel</button>
        <button class="primary" data-act="saveLayout">Save Layout</button>
      </div>
    </div>
    <div class="hc-bottom">
      <label>Size <b>${Math.round(t.scale * 100)}%</b> <input type="range" data-edit="scale" min=".65" max="1.45" step=".05" value="${t.scale}"></label>
      <label>Opacity <b>${Math.round(t.alpha * 100)}%</b> <input type="range" data-edit="alpha" min=".35" max="1" step=".05" value="${t.alpha}"></label>
      <label><input type="checkbox" data-edit="snap" ${prefs.snapGrid ? 'checked' : ''}> Snap grid</label>
      ${['jump', 'orbit', 'shoulder', 'crouch', 'stab', 'reload', 'use', 'chat', 'aim'].includes(current) ? '<label><input type="checkbox" data-edit="off" ' + (t.off ? 'checked' : '') + '> Hide</label>' : ''}
    </div>
  </section>`
}

let before = ''
export function startEdit() {
  current = 'joystick'
  before = JSON.stringify({ layout: prefs.layout, touchMode: prefs.touchMode, leftHand: prefs.leftHand })
}
export function finishEdit(cancel: boolean) {
  if (cancel) {
    const snap = JSON.parse(before)
    prefs.layout = snap.layout
    prefs.touchMode = snap.touchMode
    prefs.leftHand = snap.leftHand
  }
  save()
}
export function setupLayout() {
  let pointer = -1
  const editing = () => document.body.dataset.screen === 'layout'
  addEventListener('resize', layout)
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (!editing()) return
      const target = (e.target as Element).closest<HTMLElement>('#touch > *,#weapon,#pause')
      if (!target || !ids.includes(target.id)) return
      e.stopPropagation()
      e.preventDefault()
      current = target.id
      pointer = e.pointerId
      try {
        target.setPointerCapture(pointer)
      } catch {}
      $('ui').innerHTML = editor()
      layout()
    },
    true,
  )
  document.addEventListener('pointermove', (e) => {
    if (editing() && e.pointerId === pointer) {
      const item = slot(current)
      let nx = prefs.leftHand ? 1 - e.clientX / innerWidth : e.clientX / innerWidth
      let ny = e.clientY / innerHeight
      if (prefs.snapGrid) {
        nx = Math.round(nx * 50) / 50
        ny = Math.round(ny * 50) / 50
      }
      item.x = Math.max(0.02, Math.min(0.98, nx))
      item.y = Math.max(0.04, Math.min(0.96, ny))
      layout()
    }
  })
  addEventListener('pointerup', () => (pointer = -1))
  addEventListener('pointercancel', () => (pointer = -1))
  document.addEventListener(
    'click',
    (e) => {
      if (editing() && (e.target as Element).closest('#hud')) e.stopPropagation()
    },
    true,
  )
  document.addEventListener('input', (e) => {
    const t = e.target as HTMLInputElement
    if (t.dataset.edit === 'snap') {
      prefs.snapGrid = t.checked
      return
    }
    if (t.dataset.edit) {
      Object.assign(slot(current), { [t.dataset.edit]: t.type === 'checkbox' ? t.checked : +t.value })
      const b = t.previousElementSibling
      if (b && b.tagName === 'B') b.textContent = Math.round(+t.value * 100) + '%'
      layout()
    }
  })
}
export function cancelBind() {
  capture = ''
}
