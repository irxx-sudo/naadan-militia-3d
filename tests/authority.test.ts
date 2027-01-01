import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matchMaker } from '@colyseus/core'
import { Client, Room } from 'colyseus.js'
import { boot, Junction } from '../server'
import { empty, pickups, clip } from '../shared/config'
import { State, FX } from '../shared/sim'
const sleep = (n: number) => new Promise((r) => setTimeout(r, n))
async function wait(fn: () => boolean) {
  for (let i = 0; i < 240; i++) {
    if (fn()) return
    await sleep(30)
  }
  throw Error('Timeout ' + fn)
}
function listen(room: Room) {
  const frames: State[] = [],
    events: FX[] = []
  room.onMessage('frame', (v: { s: State; events: FX[] }) => {
    frames.push(v.s)
    events.push(...v.events)
  })
  room.onMessage('lobby', () => {})
  return { frames, events, latest: () => frames.at(-1) }
}
test('two Colyseus clients see one pickup, synced damage and score, then play a rematch', async () => {
  const { server, http } = await boot(0, '127.0.0.1')
  try {
    const addr = http.address()
    assert(addr && typeof addr !== 'string')
    const url = 'ws://127.0.0.1:' + addr.port
    const a = await new Client(url).create('private', { name: 'Tester A', style: [4, 1, 99] }),
      first = listen(a)
    const b = await new Client(url).joinById(a.roomId, { name: 'Tester B' }),
      second = listen(b)
    const room = matchMaker.getLocalRoomById(a.roomId) as Junction
    const start = async () => {
      b.send('ready')
      await wait(() => !!room.members.get(b.sessionId)?.ready)
      a.send('start')
      await wait(() => room.phase === 'playing')
    }
    await start()
    // Arrange the initial test scene in-process. Clients only send production messages.
    const g = room.game!,
      [one, two] = g.s.players
    const i = pickups.findIndex((o) => o.w === 8 && o.p[1] === 0)
    one.p = [...pickups[i].p]
    two.p = [...pickups[i].p]
    one.hp = two.hp = 25
    await wait(() => !!second.latest()?.drops[i] && !!first.latest()?.drops[i])
    for (const peer of [first, second]) {
      assert.equal(peer.events.filter((e) => e.kind === 'pickup' && e.w === 8).length, 1)
      assert.deepEqual(
        peer.latest()!.players.map((p) => p.hp),
        [75, 25],
      )
    }
    one.p = [4, 0.02, 13]
    two.p = [4.32, 0.02, 10]
    one.protected = two.protected = 0
    two.hp = 100
    one.focus = 1
    for (let seq = 425; seq < 463; seq++) {
      a.send('input', { ...empty(), seq, pitch: -0.18, fire: true, aim: true })
      await sleep(34)
    }
    await wait(() => !!first.latest()?.players[0].kills && !!second.latest()?.players[0].kills)
    for (const peer of [first, second]) {
      const [p, q] = peer.latest()!.players
      assert.deepEqual(p.style, [4, 1, ...Array(11).fill(0)])
      assert.equal(p.kills, 1)
      assert.equal(peer.events.filter((e) => e.kind === 'hit').length, 8)
      assert.equal(q.deaths, 1)
      assert.equal(q.hp, 0)
    }
    await wait(() => second.latest()?.players[1].hp === 100)
    one.slots[0] = clip(4)
    one.p = [4, 0, 13]
    two.p = [4.32, 0, 10]
    two.protected = 0
    for (let seq = 470; seq <= 482; seq++) {
      a.send('input', { ...empty(), seq, aim: true, fire: seq === 480, pitch: -0.18 })
      await sleep(34)
    }
    await wait(() => [first, second].every((peer) => peer.latest()!.players[0].ack >= 481))
    for (const peer of [first, second]) {
      const [p, q] = peer.latest()!.players
      assert(p.aim && p.focus > 0.99)
      assert.equal(p.slots[0].n, 4)
      assert.equal(q.hp, 35)
      assert.equal(peer.events.filter((e) => e.kind === 'hit' && e.amount === 65).length, 1)
    }
    g.s.left = 0.05
    await wait(() => room.phase === 'lobby' && second.latest()?.left === 0)
    await start()
    a.send('input', { ...empty(), seq: 1, fly: true })
    await wait(() => second.latest()?.players[0].ack === 1)
    assert.equal(second.latest()!.players[0].kills, 0)
    const pilot = room.game!.s.players[0]
    pilot.fuel = 0.1
    a.send('input', { ...empty(), seq: 2, fly: true, fuel: 100, cooldown: 0 })
    await wait(() => !!second.latest()?.players[0].cooldown)
    assert(!second.latest()!.players[0].flying)
    assert(second.latest()!.players[0].cooldown > 7)
    a.send('input', { ...empty(), seq: 3, fly: true, fire: true, cooldown: 0 })
    await wait(() => first.latest()?.players[0].ack === 3)
    assert(!first.latest()!.players[0].flying)
    await a.leave()
    await b.leave()
  } finally {
    await server.gracefullyShutdown(false)
  }
})

test('opt-in squad queue, host restrictions, cancellation, two teams and return to party', async () => {
  const { server, http } = await boot(0, '127.0.0.1')
  try {
    const addr = http.address()
    assert(addr && typeof addr !== 'string')
    const host = '127.0.0.1:' + addr.port
    const client = () => new Client('ws://' + host)
    const lookup = async () => (await (await fetch('http://' + host + '/api/opponents')).json()).room
    const a = await client().create('private', { teams: true, max: 4 })
    listen(a)
    const b = await client().joinById(a.roomId)
    listen(b)
    const room = matchMaker.getLocalRoomById(a.roomId) as Junction
    const join = async () => {
      const p = await client().joinById(a.roomId, { challenge: true })
      listen(p)
      return p
    }
    b.send('search')
    a.send('search')
    await sleep(120)
    assert.equal(await lookup(), undefined)
    b.send('ready')
    await wait(() => room.members.get(b.sessionId)!.ready)
    a.send('search')
    await wait(() => room.searching)
    assert.equal(await lookup(), a.roomId)
    await join()
    a.send('cancelSearch')
    await wait(() => !room.searching && room.members.size === 2)
    assert.equal(await lookup(), undefined)
    a.send('search')
    await wait(() => room.searching)
    const c = await join(),
      d = await join()
    await wait(() => room.countdown > 0)
    assert.equal(await lookup(), undefined)
    room.countdown = 0.05
    await wait(() => room.phase === 'playing')
    const team = (p: Room) => room.game!.s.players.find((m) => m.id === p.sessionId)!.team
    assert.equal(team(a), team(b))
    assert.equal(team(c), team(d))
    assert.notEqual(team(a), team(c))
    room.game!.s.left = 0.05
    await wait(() => room.phase === 'lobby' && room.members.size === 2)
    assert.deepEqual([...room.members.keys()], [a.sessionId, b.sessionId])
    await b.leave()
    await a.leave()
  } finally {
    await server.gracefullyShutdown(false)
  }
})
