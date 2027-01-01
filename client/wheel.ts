import lines from '../shared/dialogues.json'
import { $, esc, prefs } from './settings'
const calls = lines.filter((l) => l.id)
const paths = [
  'M9 23V11a2 2 0 0 1 4 0v8V7a2 2 0 0 1 4 0v10V9a2 2 0 0 1 4 0v8-4a2 2 0 0 1 4 0v10q-1 8-8 8T6 23l-3-5q0-4 4-1l2 3M4 3L1 9M27 3l4 7',
  'M16 3L1 29h30zM16 12v7m0 5v.3',
  'M3 26V10l3-6 3 6v16zM13 26V10l3-6 3 6v16zM23 26V10l3-6 3 6v16zM2 30h28',
  'M7 8q9-6 18-2l-4-4m4 4-5 4M16 12a4 4 0 1 0 .01 0M9 29q0-13 14 0zM5 16a3 3 0 1 0 .01 0M27 16a3 3 0 1 0 .01 0M2 29q0-5 5-5m18 0q5 0 5 5',
  'M16 2L3 6v8q0 11 13 16 13-5 13-16V6zM9 15l5 5 9-10',
  'M3 14h5v15H3zM8 16q6-5 8-13 6 0 3 10h8q4 0 2 6l-3 8q-1 2-5 2H8',
]
const message = 'M7 4h18q5 0 5 6v8q0 6-5 6H14l-8 6v-6q-4 0-4-6v-8q0-6 5-6M9 14h.3m6.4 0h.3m6.4 0h.3'
let selected = '',
  dx = 0,
  dy = 0,
  held = -1
const polar = (i: number, r: number) => [
  300 + r * Math.sin((i * Math.PI) / 3),
  300 - r * Math.cos((i * Math.PI) / 3),
]
export function chatWheel(page: number) {
  selected = ''
  dx = dy = 0
  $('chatShade').classList.toggle('lite', prefs.quality === 'Low' || prefs.quality === 'Battery Saver' || prefs.batterySaver)
  const pieces = [0, 9, 13, 3, 1, 5, 2, 4, 8, 12, 15, 17, 6, 7, 10, 11, 14, 16].slice(6 * page, 6 * page + 6)
  return `<section class="comms"><svg class="wheel" viewBox="0 0 600 600">
 <defs><radialGradient id="shine" gradientUnits="userSpaceOnUse" cx="300" cy="300" r="290"><stop offset=".3" stop-color="#ffb223"/><stop offset=".53" stop-color="#482e0b"/><stop offset=".76" stop-color="#67410e"/><stop offset="1" stop-color="#ffb721"/></radialGradient></defs>
 <circle cx="300" cy="300" r="290" fill="#102431ef"/>
 ${pieces
   .map((j, i) => {
     const [x, y] = polar(i, 190)
     const words = calls[j].id!.replaceAll('_', ' ').toUpperCase().replace('LETS', 'LET’S')
     const rows = words.length > 9 ? words.split(' ') : [words]
     return `<g role="button" aria-label="${words}" data-act="say-${calls[j].id}"><title>${esc(calls[j].subtitle)}</title>
 <path class="sector" d="M300 300 L${polar(i - 0.5, 290)} A290 290 0 0 1 ${polar(i + 0.5, 290)}Z"/>
 <g transform="translate(${x} ${y - 6})"><path class="symbol" transform="translate(-24 -46) scale(1.5)" d="${page ? message : paths[i]}"/>
 ${rows.map((w, k) => `<text y="${34 + 29 * k}">${w}</text>`).join('')}</g></g>`
   })
   .join('')}
 <g data-act="back" role="button" aria-label="Cancel"><circle cx="300" cy="300" r="82"/><path class="symbol" transform="translate(268 268) scale(2)" d="${message}"/></g></svg>
 <footer><span>Drag &amp; release</span><button data-act="moreChat">More · ${page + 1} / 3 ›</button><button data-act="back">× Cancel</button></footer></section>`
}
export function closeWheel() {
  held = -1
  const node = document.querySelector<HTMLElement>('.comms')
  if (!node) return
  node.classList.add('closing')
  node.inert = true
  node.querySelectorAll('[data-act]').forEach((el) => el.removeAttribute('data-act'))
  $('chatShade').append(node)
  setTimeout(() => node.remove(), 180)
}
export function setupWheel(action: (a: string) => void) {
  const open = () => document.body.dataset.screen === 'chat'
  let browsing = false
  document.addEventListener('pointerlockchange', () => {
    // Escape may be consumed by the browser before it reaches the game.
    if (open() && !document.pointerLockElement && !browsing) action('back')
    browsing = false
  })
  const pad = $('chat')
  pad.onpointerdown = (e) => {
    if (e.pointerType === 'mouse' || open()) return
    e.preventDefault()
    held = e.pointerId
    pad.setPointerCapture(held)
    action('chat')
  }
  pad.onclick = (e) => {
    if (open()) e.stopPropagation()
  }
  addEventListener('pointermove', (e) => {
    if (!open() || (e.pointerType !== 'mouse' && e.pointerId !== held)) return
    const wheel = document.querySelector<SVGElement>('#ui .wheel')!
    const b = wheel.getBoundingClientRect(),
      r = b.width / 2
    if (document.pointerLockElement) {
      dx += e.movementX
      dy += e.movementY
      const k = Math.max(1, Math.hypot(dx, dy) / (0.78 * r))
      dx /= k
      dy /= k
    } else {
      dx = e.clientX - b.x - r
      dy = e.clientY - b.y - r
    }
    const d = Math.hypot(dx, dy)
    const index =
      d > (document.pointerLockElement ? 10 : 0.27 * r) && d < r
        ? (Math.round((Math.atan2(dx, -dy) * 3) / Math.PI) + 6) % 6
        : -1
    selected = ''
    wheel.querySelectorAll<SVGGElement>('[data-act^="say-"]').forEach((el, i) => {
      el.classList.toggle('chosen', i === index)
      if (index === i) selected = el.dataset.act!
    })
  })
  addEventListener('pointerup', (e) => {
    if (e.pointerId !== held) return
    held = -1
    if (open() && selected) action(selected)
  })
  addEventListener('pointercancel', (e) => {
    if (e.pointerId === held && open()) action('back')
  })
  document.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).matches('#ui .comms,#ui .wheel')) action('back')
  })
  return () => {
    if (!open()) return
    if (selected) return action(selected)
    if (document.pointerLockElement) {
      browsing = true
      document.exitPointerLock()
    }
  }
}
