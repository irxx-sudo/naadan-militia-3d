import { factory, tune } from '../shared/balance'
import type { Client, Room } from 'colyseus.js'
import { prefs } from './settings'
import type { State, FX } from '../shared/sim'
export type Lobby = {
  balance?: Record<string, number>
  announcement?: string
  members: { id: string; name: string; skin: number; ready: boolean; connected: boolean }[]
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
    // Vite dev and preview use a separate server. Otherwise the page and server share an origin.
    (['5173', '4173'].includes(location.port) ? location.hostname + ':2567' : location.host)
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
    api ??= new (await import('colyseus.js')).Client(endpoint)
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
          : 'Server unavailable. Offline battle is available.',
    )
  }
}
export function leave() {
  tune(factory)
  epoch++
  room?.leave()
  room = undefined
  lobby = undefined
  ping = 0
  status = 'Local'
}
