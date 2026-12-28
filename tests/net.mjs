import { Client } from 'colyseus.js'
import assert from 'node:assert/strict'
const url = process.env.SERVER || 'ws://localhost:2567'
const wait = (n) => new Promise((r) => setTimeout(r, n))
async function until(fn) {
  for (let i = 0; i < 90; i++) {
    if (fn()) return
    await wait(100)
  }
  throw Error('Timed out on ' + fn)
}
function watch(room) {
  const state = { room, chat: [], events: [] }
  room.onMessage('lobby', (l) => (state.l = l))
  room.onMessage('frame', (f) => {
    state.s = f.s
    state.events.push(...f.events)
  })
  room.onMessage('chat', (v) => state.chat.push(v.line))
  room.onLeave(() => {})
  room.send('sync')
  return state
}
const one = new Client(url),
  two = new Client(url)
const a = watch(await one.create('private', { max: 2, teams: true, name: 'Appu', skin: 1 }))
const b = watch(await two.joinById(a.room.roomId, { name: 'Gopi', skin: 2 }))
await until(() => a.l?.members.length === 2)
assert.equal(b.room.roomId, a.room.roomId)
console.log(
  'Private lobby',
  a.l.code,
  a.l.members.map((p) => p.name),
)
await assert.rejects(() => new Client(url).joinById(a.room.roomId, {}))
b.room.send('start')
await wait(120)
assert(!b.s)
b.room.send('ready')
await until(() => a.l.members[1].ready)
a.room.send('start')
await until(() => b.s && a.s)
assert.notEqual(a.s.players[0].team, a.s.players[1].team)
const p = () => b.s.players.find((p) => p.id === a.room.sessionId)
const start = p().p
a.room.send('input', { seq: 1, hp: 999, x: 0, z: 900, yaw: 0, pitch: 0 })
await wait(180)
assert.equal(p().hp, 100)
assert.equal(p().ack, 0)
a.room.send('chat', 'not_allowed')
a.room.send('chat', 'thanks')
a.room.send('chat', 'thanks')
for (let i = 1; i <= 16; i++) {
  a.room.send('input', {
    seq: i,
    x: 0,
    z: 1,
    fly: true,
    jump: false,
    fire: true,
    use: false,
    melee: false,
    reload: false,
    aim: false,
    pitch: 0,
    yaw: 1,
    slot: -1,
  })
  await wait(34)
}
await until(() => p().ack === 16)
assert(p().fuel < 100 && p().p[1] > start[1] + 0.5 && p().slots[0].n < 30)
assert.deepEqual(a.chat, ['thanks'])
assert.equal(b.chat.length, 0)
console.log('Position, ammo, jet, invalid request, team chat and cooldown passed')
const token = b.room.reconnectionToken
b.room.connection.close(4011)
await wait(250)
const returned = watch(await two.reconnect(token))
await until(() => returned.s)
await a.room.leave()
await until(() => returned.l?.host === returned.room.sessionId)
console.log('Reconnect and host migration passed')
await returned.room.leave()
const q = watch(await one.joinOrCreate('quick', { name: 'Quick 1' })),
  r = watch(await two.joinOrCreate('quick', { name: 'Quick 2' }))
assert.equal(q.room.roomId, r.room.roomId)
await until(() => r.s && q.s)
assert.equal(q.s.players.length, 2)
assert.equal(q.s.players[0].team, 0)
console.log('Public matchmaking passed')
await q.room.leave()
await r.room.leave()
// A full 4v4 room of human clients. No local bot substitutes.
const full = [watch(await one.create('private', { name: 'Captain', max: 8, teams: true }))]
for (let i = 1; i < 8; i++) {
  const r = watch(await new Client(url).joinById(full[0].room.roomId, { name: 'Player ' + i, skin: i % 4 }))
  full.push(r)
  r.room.send('ready')
}
await until(() => full[0].l?.members.length === 8 && full[0].l.members.slice(1).every(p => p.ready))
await assert.rejects(() => new Client(url).joinById(full[0].room.roomId, {}))
full[0].room.send('start')
await until(() => full.every(c => c.s?.players.length === 8))
for (const c of full) {
  assert(c.s.players.every(p => !p.bot))
  for (const team of [1, 2]) assert.equal(c.s.players.filter(p => p.team === team).length, 4)
}
console.log('Eight clients in 4v4, ninth seat refused')
await Promise.all(full.map(c => c.room.leave()))
