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
export function keyName(key: string) {
  return (prefs.bindings[key] || key).replace(/^(Key|Digit)/, '')
}
export function keyAction(code: string) {
  return Object.keys(bindings).find((k) => (prefs.bindings[k] || k) === code) ?? ''
}
let capture = ''
export function mapping() {
  capture = ''
  return (
    '<div class="keylist">' +
    Object.entries(bindings)
      .map(
        ([k, label]) => '<button data-act="bind-' + k + '">' + label + ' <b>' + keyName(k) + '</b></button>',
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
  if (keyAction(e.code) && keyAction(e.code) !== capture) {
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
    // Take normally stays hidden until the player approaches a drop.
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
  return `<section class="editor"><div>Drag controls · <b>${current}</b></div>
 <label>Size <input type="range" data-edit="scale" min=".65" max="1.45" step=".05" value="${t.scale}"></label>
 <label>Opacity <input type="range" data-edit="alpha" min=".35" max="1" step=".05" value="${t.alpha}"></label>
 ${['jump', 'orbit', 'shoulder', 'crouch', 'stab', 'reload', 'use', 'chat', 'aim'].includes(current) ? '<label>Hide <input type="checkbox" data-edit="off" ' + (t.off ? 'checked' : '') + '></label>' : ''}
 <button data-act="restore">Reset</button><button class="primary" data-act="saveLayout">Save</button><button data-act="cancelLayout">Cancel</button></section>`
}
let before = ''
export function startEdit() {
  current = 'joystick'
  before = JSON.stringify(prefs.layout)
}
export function finishEdit(cancel: boolean) {
  if (cancel) prefs.layout = JSON.parse(before)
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
      target.setPointerCapture(pointer)
      $('ui').innerHTML = editor()
      layout()
    },
    true,
  )
  document.addEventListener('pointermove', (e) => {
    if (editing() && e.pointerId === pointer) {
      const item = slot(current)
      item.x = prefs.leftHand ? 1 - e.clientX / innerWidth : e.clientX / innerWidth
      item.y = e.clientY / innerHeight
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
    if (t.dataset.edit) {
      Object.assign(slot(current), { [t.dataset.edit]: t.type === 'checkbox' ? t.checked : +t.value })
      layout()
    }
  })
}
export function cancelBind() {
  capture = ''
}
