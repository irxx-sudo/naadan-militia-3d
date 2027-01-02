import { $, esc, prefs } from './settings'
import * as net from './network'
const modal = document.createElement('dialog')
modal.className = 'socialBox'
document.body.append(modal)
const uid = () => document.body.dataset.account
const call = async (op: string, b?: any) => (await import('./account')).api(op, b)
let inbox: { friends: any[]; blocked: any[] } = { friends: [], blocked: [] }
let topic = '',
  peer = '',
  messages: any[] = [],
  squad: any[] = [],
  muted = new Set<string>(),
  lastCount = 0
let enter: (code: string) => void, notify: (text: string) => void
const btn = (cmd: string, text: string, id = '') =>
  `<button data-social="${cmd}" value="${esc(id)}">${text}</button>`
const clock = (t: string) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
const portrait = (n: number) =>
  `<img alt="" src="/art/${['kunjumon', 'ammini_amma', 'driver_babu', 'shibu'][n]}.webp">`
const friend = (id: string) => inbox.friends.find((p) => p.id === id)
function card(p: any) {
  const id = p.id
  const f = friend(id)
  const actions =
    id === uid()
      ? 'You'
      : !f
        ? btn('request', 'Add friend', id)
        : f.accepted
          ? (f.invite
              ? btn('enter', 'Accept invite', f.invite) + btn('dismiss', 'Decline', id)
              : f.room && !net.room
                ? btn('enter', 'Join', f.room)
                : '') +
            (net.lobby?.private && net.room?.sessionId === net.lobby?.host
              ? btn('invite', 'Invite', id)
              : '') +
            btn('messages', 'Message' + (f.unread ? ' (' + f.unread + ')' : ''), id) +
            btn('mute', f.muted ? 'Unmute' : 'Mute', id) +
            btn('remove', 'Remove', id)
          : f.outgoing
            ? btn('remove', 'Cancel request', id)
            : btn('accept', 'Accept', id) + btn('remove', 'Decline', id)
  return `<article>${portrait(p.avatar)}<details><summary>${esc(p.name)} · LV ${1 + Math.floor(p.xp / 500)} ${f?.status || ''}</summary>
 <small>${p.id} · ${p.matches} matches · ${p.wins} wins · ${p.kills} eliminations · ${p.xp} XP</small>
 ${id !== uid() ? btn('report', 'Report', id) + btn('block', 'Block', id) : ''}</details><div>${actions}</div></article>`
}
function chat() {
  const feed = $('thread')
  if (!feed) return
  const rows = topic === 'squad' ? squad.filter((m) => !muted.has(m.id)) : messages
  const html =
    (topic === 'messages' && messages.length >= 25 ? btn('older', 'Earlier messages') : '') +
    rows
      .map(
        (m) =>
          `<p><b>${esc(m.name || (m.src === uid() ? prefs.name : friend(peer)?.name || 'Friend'))}</b> <small>${clock(m.sent || m.at)}</small>　${esc(m.body || m.text)}</p>`,
      )
      .join('')
  if (feed.innerHTML !== html) {
    const end = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 30
    feed.innerHTML = html
    if (end) feed.scrollTop = feed.scrollHeight
  }
}
function paint() {
  const pane = $('community')
  if (!pane || !modal.open) return
  if (topic === 'inbox') {
    const html =
      inbox.friends.map(card).join('') ||
      '<p>Find friends by username or player ID. Create a private room to invite them.</p>'
    const next = html + inbox.blocked.map((p) => btn('unblock', 'Unblock ' + esc(p.name), p.id)).join('')
    if (pane.dataset.rows !== next) {
      pane.innerHTML = next
      pane.dataset.rows = next
    }
  }
  if (topic === 'squad' || topic === 'messages') chat()
}
let refreshing = false
async function refresh() {
  if (!uid() || document.hidden || document.body.classList.contains('play') || refreshing) return
  refreshing = true
  try {
    inbox = await call('inbox')
    const count = inbox.friends.reduce(
      (n, p) => n + p.unread + Number(!!p.invite) + Number(!p.accepted && !p.outgoing),
      0,
    )
    if (count > lastCount && !modal.open)
      notify('Friends · ' + count + (count === 1 ? ' new notification' : ' new notifications'))
    lastCount = count
    document
      .querySelectorAll('[data-act=friends]')
      .forEach((el) => el.setAttribute('data-count', count ? String(count) : ''))
    if (modal.open && topic === 'messages') {
      const id = peer
      const f = friend(id)
      if (!f?.accepted) {
        messages = []
        if ($('socialError')) $('socialError').textContent = 'Conversation unavailable'
      } else if ((f.latest ?? null) !== (messages.at(-1)?.sent ?? null)) {
        const latest = await call('messages', { id })
        if (peer === id && topic === 'messages') messages = latest
      }
    }
    paint()
  } finally {
    refreshing = false
  }
}
export function community(join: (code: string) => void, note: (s: string) => void) {
  enter = join
  notify = note
  if (uid()) {
    let timer = 0
    const tick = () => {
      window.clearTimeout(timer)
      if (document.hidden) return
      void refresh().catch(() => {})
      timer = window.setTimeout(tick, modal.open ? 6000 : 15000)
    }
    tick()
    document.addEventListener('visibilitychange', tick)
    addEventListener('online', tick)
    addEventListener('saveconflict', () => note('A newer cloud save exists. Saving paused. Reload to use the newer save.'))
    addEventListener('syncerror', () => note('Account sync interrupted. Check your connection.'))
  }
  addEventListener('squad', (e) => {
    const m = (e as CustomEvent).detail
    if (muted.has(m.id)) return
    squad.push(m)
    if (squad.length > 80) squad.shift()
    if (modal.open && topic === 'squad') chat()
    else note(m.name + ' · ' + m.text.slice(0, 55))
  })
  addEventListener('clearsquad', () => {
    squad = []
    muted.clear()
  })
}
export function closeCommunity() {
  modal.close()
}
export function openSocial(tab: string, id = '') {
  run(tab, id).catch(fail)
}
function fail(e: any) {
  if ($('socialError')) $('socialError').textContent = e.message
  else notify(e.message)
}
async function run(tab: string, id = '') {
  if (tab === 'copyId' && id) {
    navigator.clipboard
      ?.writeText(id)
      .then(() => notify('Player ID copied'))
      .catch(() => notify(id))
    return
  }
  if (tab === 'close') return modal.close()
  if (tab === 'signin') {
    location.hash = 'signin'
    location.reload()
    return
  }
  if (tab === 'enter') {
    if (net.room) return fail(Error('Leave your current room to join another'))
    modal.close()
    enter(id)
    return
  }
  if (tab === 'logout' || tab === 'delete') return (await import('./account')).logout(tab === 'delete')
  if (tab === 'silence') {
    if (muted.has(id)) muted.delete(id)
    else muted.add(id)
    tab = 'squad'
  }
  if (tab === 'older') {
    const thread = peer, before = messages[0]?.id
    if (!before) return
    const earlier = await call('messages', { id: thread, before })
    if (topic !== 'messages' || peer !== thread || messages[0]?.id !== before) return
    messages = [...earlier, ...messages]
    chat()
    return
  }
  if (
    [
      'request',
      'remove',
      'accept',
      'report',
      'block',
      'unblock',
      'invite',
      'dismiss',
      'mute',
      'privacy',
    ].includes(tab)
  ) {
    const text = tab === 'report' ? prompt('Describe the issue for the moderation team') : ''
    if (text === null) return
    await call(tab, { id, text })
    if (tab === 'invite' || tab === 'report') {
      $('socialError').textContent =
        tab === 'invite' ? 'Invitation sent · valid for 3 minutes' : 'Report received'
      return
    }
    tab = tab === 'privacy' ? 'account' : 'inbox'
  }
  if (tab === 'friends') tab = 'inbox'
  const term = tab === 'search' ? ($('find') as HTMLInputElement).value : ''
  topic = tab
  peer = id
  messages = []
  if (!modal.open) modal.showModal()
  const room = net.lobby?.private && net.lobby.phase === 'lobby'
  modal.innerHTML = `<header><h2>${tab === 'top' ? 'Leaderboard' : tab === 'account' ? 'Player profile' : 'Friends & chat'}</h2>${btn('close', 'Close ×')}</header>
 <div class="socialNav">${room ? btn('squad', 'Squad chat') : ''}${btn('inbox', 'Friends') + btn('recent', 'Recent players') + btn('top', 'Leaderboard') + btn('account', 'Account')}</div>
 <output id="socialError"></output><section id="community"></section>`
  const el = $('community')
  if (tab === 'squad' || tab === 'messages') {
    el.innerHTML = `<h3>${tab === 'squad' ? 'Room ' + net.lobby?.code : esc(friend(peer)?.name || 'Private chat')}</h3>
 ${
   tab === 'squad'
     ? net.lobby?.members
         .filter((p) => p.id !== net.room?.sessionId)
         .map(
           (p) =>
             btn('silence', (muted.has(p.id) ? 'Unmute ' : 'Mute ') + esc(p.name), p.id) +
             (p.user && uid() ? btn('report', 'Report', p.user) : ''),
         )
         .join('')
     : ''
 }
 <div id="thread"></div><form id="compose"><input required maxlength="320" placeholder="Type a message…" autocomplete="off"><button class="primary">Send</button></form>`
    chat()
    if (tab === 'messages') {
      const batch = await call('messages', { id })
      if (peer === id) {
        messages = batch
        chat()
      }
    }
    return
  }
  if (!uid()) {
    el.innerHTML =
      `<p>${esc(prefs.name)} · ${prefs.wins} wins · ${prefs.kills} eliminations · Personal best ${prefs.best}</p><p>Guests can play offline or share a room code for private matches and squad chat.</p>` +
      (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
        ? btn('signin', 'Sign in to connect with friends')
        : '<p>Online accounts and rankings are disabled on this server.</p>')
    return
  }
  if (tab === 'account') {
    const p = await call('me'),
      history = await call('history')
    el.innerHTML =
      card(p) +
      btn('copyId', 'Copy Player ID', p.id) +
      btn('privacy', p.hidden ? 'Show in search and rankings' : 'Hide from search and rankings') +
      btn('logout', 'Sign out') +
      btn('delete', 'Delete account') +
      '<h3>Online results (last 20)</h3>' +
      history
        .map(
          (h: any) =>
            `<p>${new Date(h.played).toLocaleString()} · ${h.outcome} · ${h.kills} K / ${h.deaths} D</p>`,
        )
        .join('')
    return
  }
  if (tab === 'inbox' || tab === 'search') {
    el.insertAdjacentHTML(
      'beforebegin',
      `<form id="lookup"><input id="find" maxlength="40" required placeholder="Search username or ID" value="${esc(term)}"><button class="primary">Search</button></form>`,
    )
  }
  await refresh()
  if (tab !== 'inbox') {
    const rows = await call(tab, { term })
    el.innerHTML = rows.map(card).join('') || '<p>No players to show yet.</p>'
  }
}
modal.onclick = (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-social]')
  if (b) openSocial(b.dataset.social!, b.value)
}
modal.onsubmit = (e) => {
  e.preventDefault()
  const f = e.target as HTMLFormElement
  if (f.id === 'lookup') return openSocial('search')
  const input = f.querySelector('input')!,
    text = input.value.trim()
  if (!text) return
  input.value = ''
  if (topic === 'squad') net.send('squad', text)
  else call('send', { id: peer, text }).then(refresh).catch(fail)
}
