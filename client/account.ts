import { createClient } from '@supabase/supabase-js'
import { $, prefs, esc } from './settings'
import { apiBase } from './network'
import { idbSet } from './store'

const client = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
  { auth: { flowType: 'pkce' } },
)
const auth = client.auth
type Start = (target: string) => void
let me: any,
  syncing = 0
export async function api(op: string, b: any = {}) {
  const session = (await auth.getSession()).data.session
  if (me && session?.user.id !== me.id) throw Error('Session changed. Reload to switch player.')
  if (!session) throw Error('Sign in again')
  const r = await fetch(apiBase + '/api/social', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(30000),
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session.access_token },
    body: JSON.stringify({ ...b, op }),
  })
  const response = await r.json().catch(() => null)
  if (!r.ok) throw Error(response?.error || 'Account service unavailable')
  return response
}
const heroes = ['Kunjumon', 'Ammini Amma', 'Driver Babu', 'Shibu']
const localKeys = ['xp', 'played', 'kills', 'deaths', 'best', 'wins', 'bestStreak']
function snapshot() {
  const { name, skin, avatar, style, heroes, ...rest } = prefs
  return {
    skin,
    avatar,
    style,
    heroes,
    local: Object.fromEntries(Object.entries(rest).filter(([k]) => localKeys.includes(k))),
    missions: prefs.missions,
  }
}
function enter(p: any, start: Start) {
  me = p
  const s = p.save
  Object.assign(prefs, { name: p.name, skin: p.skin, avatar: p.avatar, style: s.style, heroes: s.heroes, missions: s.missions })
  for (const k of localKeys) {
    const v = s.local?.[k]
    Object.assign(prefs, { [k]: Number.isFinite(v) && v >= 0 && v <= 1e9 ? v : 0 })
  }
  void idbSet('account-summary', { id: p.id, name: p.name, skin: p.skin, avatar: p.avatar, xp: p.xp, wins: p.wins, kills: p.kills })
  document.body.dataset.account = p.id
  let last = JSON.stringify(snapshot())
  let revision = p.save_revision, conflict = false
  let pending = Promise.resolve()
  function flush() {
    clearTimeout(syncing)
    pending = pending.then(async () => {
      const data = snapshot(), value = JSON.stringify(data)
      if (conflict || last === value) return
      try {
        const result = await api('save', { save: data, revision })
        revision = result.save_revision
        last = value
      } catch (e) {
        conflict = e instanceof Error && e.message.startsWith('Newer save')
        dispatchEvent(new Event(conflict ? 'saveconflict' : 'syncerror'))
      }
    })
    return pending
  }
  flushBeforeLogout = flush
  addEventListener('saveprofile', () => {
    clearTimeout(syncing)
    syncing = window.setTimeout(flush, 650)
  })
  document.addEventListener('visibilitychange', () => { if (document.hidden) void flush() })
  start('home')
}
function form(
  g: HTMLElement,
  title: string,
  body: string,
  submit: (f: FormData, mode: string) => Promise<void>,
  back?: () => void,
) {
  g.querySelector('section')!.innerHTML =
    `<h1>${title}</h1><form>${body}</form><output></output><button type="button" id="goBack">Back</button>`
  $('goBack').onclick = () => (back ? back() : location.replace('/'))
  const el = g.querySelector('form')!
  el.onsubmit = async (e) => {
    e.preventDefault()
    const o = g.querySelector('output')!
    const data = new FormData(el)
    const buttons = el.querySelectorAll('button')
    buttons.forEach((b) => (b.disabled = true))
    o.textContent = 'Connecting…'
    try {
      await submit(data, (e.submitter as HTMLButtonElement)?.value)
      o.textContent = 'Check your email and open the link in this browser.'
    } catch (err: any) {
      o.textContent = err.message
    } finally {
      buttons.forEach((b) => (b.disabled = false))
    }
  }
}
async function profile(g: HTMLElement, start: Start) {
  const p = await api('me')
  if (!g.isConnected) return
  if (p) return enter(p, start)
  const options = (i: number) =>
    heroes.map((h, j) => `<option value="${j}" ${i === j ? 'selected' : ''}>${h}</option>`).join('')
  form(
    g,
    'Your player',
    `<input name="name" required minlength="3" maxlength="18" placeholder="Unique username" value="${esc(prefs.name === 'Player' ? '' : prefs.name)}"><label>Avatar <select name="avatar">${options(prefs.skin)}</select></label><label>Hero <select name="skin">${options(prefs.skin)}</select></label><small>Keep this device’s progress and saved heroes. Online rankings start fresh.</small><button class="primary">Create profile</button>`,
    async (f) => {
      const data = snapshot()
      if (data.skin !== Number(f.get('skin'))) data.style = []
      data.skin = Number(f.get('skin'))
      data.avatar = Number(f.get('avatar'))
      enter(await api('create', { name: f.get('name'), save: data }), start)
    },
    async () => {
      await auth.signOut({ scope: 'local' })
      location.replace('/')
    },
  )
}
let restoring = false
export async function restore(g: HTMLElement, start: Start) {
  if (restoring) return
  restoring = true
  const recover = new URLSearchParams(location.search).has('recover')
  const { data } = await auth.getSession()
  if (!g.isConnected) return
  if (data.session && recover) {
    form(
      g,
      'Reset password',
      '<input name="password" type="password" required minlength="10" autocomplete="new-password"><button>Update password</button>',
      async (f) => {
        const { error } = await auth.updateUser({ password: String(f.get('password')) })
        if (error) throw error
        location.replace('/')
      },
    )
  } else if (data.session) {
    try {
      await profile(g, start)
    } catch {
      if (g.isConnected) $('accountLink').append('Profile unavailable. Retry or play offline.')
    }
  } else if (location.hash === '#signin') login(g, start, () => location.replace('/'))
}
export function login(g: HTMLElement, start: Start, back: () => void) {
  const url = location.origin + '/'
  form(
    g,
    'Player account',
    `${import.meta.env.VITE_AUTH_MODE === 'team-email' || import.meta.env.VITE_AUTH_MODE === 'email' ? '' : '<button formnovalidate value="google" class="primary">Continue with Google</button>'}${import.meta.env.VITE_AUTH_MODE === 'team-email' ? '<small>Verification and reset emails are limited to team testers during staging.</small>' : ''}<input type="email" name="email" required placeholder="Email" autocomplete="email"><div class="pw-wrap"><input name="password" required type="password" minlength="10" placeholder="Password · 10+ characters" autocomplete="current-password"><button type="button" class="pw-eye" aria-label="Show password">Show</button></div><button value="email">Sign in</button><button value="create">Create account</button><button value="recover" formnovalidate>Forgot password?</button>`,
    async (f, mode) => {
      const email = String(f.get('email')).trim(),
        password = String(f.get('password'))
      if (mode === 'google') {
        const { error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo: url } })
        if (error) throw error
      } else if (mode === 'recover') {
        if (!email) throw Error('Enter your email')
        const { error } = await auth.resetPasswordForEmail(email, { redirectTo: url + '?recover=1' })
        if (error) throw error
      } else {
        const { data, error } =
          mode === 'create'
            ? await auth.signUp({ email, password, options: { emailRedirectTo: url } })
            : await auth.signInWithPassword({ email, password })
        if (error) throw error
        if (data.session) await profile(g, start)
      }
    },
    back,
  )
  const eye = g.querySelector<HTMLButtonElement>('.pw-eye')
  const pw = g.querySelector<HTMLInputElement>('input[name="password"]')
  if (eye && pw) {
    eye.onclick = () => {
      const show = pw.type === 'password'
      pw.type = show ? 'text' : 'password'
      eye.textContent = show ? 'Hide' : 'Show'
    }
  }
}
let flushBeforeLogout: (() => Promise<void>) | undefined
export async function logout(remove = false) {
  if (!remove) await flushBeforeLogout?.()
  if (remove) {
    if (prompt('Type your username to permanently delete your account and messages') !== me.name) return
    await api('delete', { id: me.id })
  }
  const { error } = await auth.signOut({ scope: remove ? 'local' : 'global' })
  if (error && !remove) throw error
  location.replace('/')
}
