import { factory, tune } from '../shared/balance'
import type { Client, Room } from 'colyseus.js'
import { prefs } from './settings'
import type { State, FX } from '../shared/sim'
export type Lobby = {
  searching: boolean
  restricted: boolean
  balance?: Record<string, number>
  announcement?: string
  members: {
    challenger: boolean
    user?: string
    level?: number
    style: number[]
    id: string
    name: string
    skin: number
    ready: boolean
    connected: boolean
  }[]
  host: string
  code: string
  phase: string
  private: boolean
  teams: boolean
  max: number
  recover: boolean
  fill: boolean
  countdown: number
}
export const endpoint =
  import.meta.env.VITE_SERVER_URL ||
  (location.protocol === 'https:' ? 'wss://' : 'ws://') +
    (import.meta.env.DEV ? location.hostname + ':2567' : location.host)

// Cross-origin API base (Cloudflare Pages frontend -> Render backend)
export const apiBase = (
  import.meta.env.VITE_API_URL || endpoint.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:')
).replace(/\/$/, '')

// A cached PWA can start while the free service is asleep. Retry only the
// idempotent health probe. Replaying a room creation could leave ghost rooms.
let wake: AbortController | undefined
export async function ready(signal: AbortSignal, waiting: () => void) {
  const health = new URL('/health', apiBase + '/')
  const until = Date.now() + 90000
  while (!signal.aborted && navigator.onLine && Date.now() < until) {
    const probe = new AbortController()
    const cancel = () => probe.abort()
    signal.addEventListener('abort', cancel)
    const timer = setTimeout(cancel, 9000)
    try {
      const res = await fetch(health, { cache: 'no-store', signal: probe.signal })
      if (res.ok && (await res.json()).ok === true) return
    } catch {
      // Render can return a temporary HTML page during startup.
    } finally {
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
    }
    if (signal.aborted) break
    waiting()
    await new Promise((resolve) => setTimeout(resolve, 2200))
  }
  throw Error('Service unavailable')
}
let api: Client
export let room: Room | undefined,
  ping = 0,
  status = 'Local',
  lobby: Lobby | undefined
let epoch = 0
export function send(type: string, value: unknown = {}) {
  room?.send(type, value)
}
export async function join(
  kind: string,
  code: string,
  options: any,
  hooks: {
    state: (s: State, e: FX[]) => void
    notice: (message: string) => void
    changed: () => void
    chat: (id: string, line: string) => void
    error: (s: string) => void
  },
) {
  const attempt = ++epoch
  status = 'Connecting'
  lobby = undefined
  hooks.changed()
  const info = { name: prefs.name, skin: prefs.skin, style: prefs.style, ...options }
  function bind(r: Room) {
    if (attempt !== epoch) {
      r.leave()
      return
    }
    room = r
    status = 'Connected'
    r.onMessage('squad', (detail) => {
      if (room === r) dispatchEvent(new CustomEvent('squad', { detail }))
    })
    r.onMessage('notice', (message: string) => {
      if (r === room) hooks.notice(message)
    })
    r.onMessage('lobby', (l: Lobby) => {
      if (room !== r) return
      if (l.balance) tune(l.balance)
      if (l.announcement && l.announcement !== lobby?.announcement) hooks.notice(l.announcement)
      lobby = l
      hooks.changed()
    })
    r.onMessage('frame', ({ s, events }) => {
      if (room === r) hooks.state(s, events)
    })
    r.onMessage('chat', (m) => {
      if (room === r) hooks.chat(m.id, m.line)
    })
    r.onLeave(async (code) => {
      if (code === 4003 && attempt === epoch) {
        const results = document.body.dataset.screen === 'results'
        leave()
        if (!results) hooks.error('Squad matchmaking ended')
        return
      }
      if (code === 4002 && attempt === epoch) {
        leave()
        hooks.error('Removed by host')
        return
      }
      if (attempt !== epoch) return
      status = 'Reconnecting'
      hooks.changed()
      for (let i = 0; i < 5 && attempt === epoch; i++) {
        await new Promise((a) => setTimeout(a, 1000))
        try {
          const next = await api.reconnect(r.reconnectionToken)
          bind(next)
          return
        } catch {}
      }
      if (attempt === epoch) {
        leave()
        hooks.error('Connection lost. Offline battle is available.')
      }
    })
    r.onError(() => {})
    r.onMessage('pong', (t: number) => {
      if (room === r) ping = Math.round(performance.now() - t)
    })
    const measure = () => {
      if (room === r) send('ping', performance.now())
    }
    const timer = setInterval(measure, 2500)
    r.onLeave(() => clearInterval(timer))
    measure()
    send('sync')
    hooks.changed()
  }
  try {
    wake?.abort()
    const controller = (wake = new AbortController())
    await ready(controller.signal, () => {
      if (attempt === epoch && status === 'Connecting') {
        status = 'Starting multiplayer server · allow a minute'
        hooks.changed()
      }
    })
    if (attempt !== epoch) return
    api ??= new (await import('colyseus.js')).Client(endpoint)
    if (kind === 'quick') {
      const listing = await fetch(new URL('/api/opponents', apiBase + '/'), {
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        cache: 'no-store',
      })
        .then((r) => r.json())
        .catch(() => null)
      if (listing?.room) {
        code = listing.room
        kind = 'challenge'
        info.challenge = true
      }
    }
    if (document.body.dataset.account)
      Object.assign(info, await (await import('./account')).api('ticket', { room: code }))
    if (attempt !== epoch) return
    const r =
      kind === 'quick'
        ? await api.joinOrCreate('quick', info)
        : kind === 'create'
          ? await api.create('private', info)
          : await api.joinById(code, info)
    bind(r)
  } catch (e: any) {
    if (attempt !== epoch) return
    ping = 0
    status = 'Local'
    hooks.error(
      /full|locked/i.test(e.message)
        ? 'Room full or match underway'
        : /not found|not defined|invalid room/i.test(e.message) || [4212, 4213].includes(e.code)
          ? 'Room not found'
          : 'Server temporarily unavailable · Offline mode available',
    )
  }
}
export function leave() {
  dispatchEvent(new Event('clearsquad'))
  tune(factory)
  epoch++
  wake?.abort()
  room?.leave()
  room = undefined
  lobby = undefined
  ping = 0
  status = 'Local'
}
