import { $ } from './settings'
import { guns, rules, type Player } from '../shared/config'

const icons = {
  voice: 'M3 9h4l5-5v16l-5-5H3z M15 8q4 4 0 8 M18 5q7 7 0 14',
  health: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  fuel: 'M4 21V4h11v17M2 21h15M4 11h11m0 3q3 0 3 3t3 0V9l-3-3',
  ammo: 'M4 18V8l2-4 2 4v10zM11 18V8l2-4 2 4v10zM18 18V8l2-4 2 4v10zM4 21h18',
  gear: 'M2 8h20v4h-9l-1 3H9l1-3H8l-2 6H3l2-6H2z',
  guard: 'M12 2L3 5v6q0 6 9 11 9-5 9-11V5zM8 11l3 3 5-6',
  kill: 'M4 4l16 16M4 20L20 4M3 8V3h5m8 18h5v-5',
  warning: 'M12 2L1 21h22zM12 9v4m0 4v.3',
}
type Kind = keyof typeof icons
const notices = new Map<HTMLElement, number>()
function remove(card: HTMLElement) {
  clearTimeout(notices.get(card))
  notices.delete(card)
  if (card.id === 'subtitle') card.replaceChildren()
  else card.remove()
}
export function notify(text: string, kind: Kind = 'warning', sender = '') {
  const feed = $('feed')
  if ([...notices.keys()].some((el) => el.dataset.key === sender + '|' + text)) return false
  const card = kind === 'voice' ? $('subtitle') : document.createElement('div')
  if (notices.has(card)) remove(card)
  if (notices.size >= 3) remove(notices.keys().next().value!)
  card.className = 'notice ' + kind
  card.dataset.key = sender + '|' + text
  card.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + icons[kind] + '"/></svg>'
  const body = document.createElement('span')
  if (sender) {
    const name = document.createElement('strong')
    name.textContent = sender
    body.append(name)
  }
  body.append(text)
  card.append(body)
  feed.prepend(card)
  const duration = kind === 'voice' ? 3100 : kind === 'guard' ? rules.protect * 1000 : 2300
  card.style.animationDuration = duration + 'ms'
  notices.set(
    card,
    window.setTimeout(() => remove(card), duration),
  )
  return true
}
let hp = 100,
  guard = false
export function resetHud() {
  notices.forEach((_, el) => remove(el))
  hp = 100
  guard = false
  $('vitals').className = ''
}
const slots = document.querySelectorAll<HTMLButtonElement>('#weapon button[data-key^=Digit]')
function value(id: string, text: string) {
  const field = $(id)
  if (field.textContent !== text) field.textContent = text
}
export function meters(p: Player, thumbs: string[]) {
  if (p.protected && !guard) notify('Spawn protection', 'guard')
  if (!p.protected && guard)
    notices.forEach((_, el) => {
      if (el.classList.contains('guard')) remove(el)
    })
  guard = !!p.protected
  if (p.hp > hp && hp > 0) $('hp').animate([{ background: '#dcffac' }, { background: '#53ce69' }], 350)
  hp = p.hp
  $('vitals').classList.toggle('low', hp > 0 && hp <= 25)
  value('life', hp + '/' + rules.hp)
  value('tank', Math.ceil((100 * p.fuel) / rules.fuel) + '%')
  $('hp').style.width = hp + '%'
  $('fuel').style.width = (100 * p.fuel) / rules.fuel + '%'
  const w = p.slots[p.slot]
  slots.forEach((button, i) => {
    const key = p.slots[i].id
    if (button.dataset.gun !== String(key)) {
      button.dataset.gun = String(key)
      button.querySelector('img')!.src = thumbs[key]
      button.title = button.ariaLabel = guns[key].name
    }
    button.classList.toggle('equipped', p.slot === i)
  })
  value('ammo', w.n + ' / ' + w.reserve)
  $('ammo').classList.toggle('empty', !w.n)
  value('shield', p.shield ? (p.blocking ? 'Blocking ' : 'Shield ') + Math.ceil(p.shield) : '')
}
