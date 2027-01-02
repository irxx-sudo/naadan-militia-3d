import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomUUID, randomUUIDv7 } from 'node:crypto'
import { PGlite } from '@electric-sql/pglite'
import { social, active, record, redeem } from '../server/social'
import { player } from '../shared/config'
test('PostgreSQL relationships, identity, private threads, invites, account saves and authoritative history', async () => {
  const d = new PGlite()
  try {
    await d.exec(readFileSync('migrations/001_social.sql', 'utf8'))
    await d.exec('create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key)')
    await d.exec(readFileSync('migrations/002_supabase.sql', 'utf8'))
    await d.exec(readFileSync('migrations/003_v161_beta.sql', 'utf8'))
    const a = randomUUID(),
      b = randomUUID(),
      c = randomUUID()
    const call = (u: string, op: string, id?: string, rest = {}) => social(d, u, { op, id, ...rest })
    for (const [id, name] of [
      [a, 'Mallu'],
      [b, 'Babu'],
      [c, 'ശിബു'],
    ]) {
      await d.query('insert into auth.users values ($1)', [id])
      await call(id, 'create', undefined, {
        name,
        save: { skin: 3, heroes: [{ name: 'Tester', skin: 1, style: [1] }] },
      })
    }
    assert.equal((await call(b, 'me')).save.heroes[0].skin, 1)
    assert.equal((await call(b, 'search', a, { term: a }))[0].name, 'Mallu')
    await call(a, 'request', b)
    await call(a, 'accept', b)
    await assert.rejects(call(a, 'send', b, { text: 'fail' }))
    await call(b, 'accept', a)
    await call(a, 'send', b, { text: 'ഹലോ 🌴 <script>' })
    assert.equal((await call(b, 'inbox')).friends[0].unread, 1)
    await assert.rejects(call(c, 'messages', a))
    await assert.rejects(call(a, 'send', b, { text: 'spam' }))
    assert.equal((await call(b, 'messages', a))[0].body, 'ഹലോ 🌴 <script>')
    const beforePoll = await call(a, 'me')
    const statements: string[] = []
    const observed = {query: (sql: string, args?: any[]) => {
      statements.push(sql)
      return d.query(sql, args)
    }}
    await social(observed, a, {op:'inbox'})
    const friend = (await social(observed, b, {op:'inbox'})).friends[0]
    const thread = await social(observed, b, {op:'messages',id:a})
    assert.equal(friend.status, 'Online')
    assert.equal(friend.unread, 0)
    assert.equal(friend.latest.getTime(), thread.at(-1).sent.getTime())
    assert(statements.every(sql => /^select /i.test(sql)))
    assert.deepEqual(await call(a,'me'), beforePoll)
    await call(b, 'mute', a)
    active.set(a, { room: 'ABC123', host: true, playing: false, open: false, connected: true })
    await call(a, 'invite', b)
    const f = (await call(b, 'inbox')).friends[0]
    assert.equal(f.invite, 'ABC123')
    assert.equal(f.status, 'In lobby')
    const { ticket } = await call(b, 'ticket', a, { room: 'ABC123' })
    assert.equal(redeem(ticket)?.permit, 'ABC123')
    assert.throws(() => redeem(ticket))
    await call(b, 'report', a, { text: 'test' })
    await call(b, 'block', a)
    await assert.rejects(call(a, 'messages', b))
    assert.equal((await call(b, 'inbox')).blocked.length, 1)
    await call(b, 'unblock', a)
    const tables = await d.query("select relrowsecurity from pg_class where relnamespace='junction'::regnamespace and relkind='r'")
    assert.equal(tables.rows.length,8)
    assert(tables.rows.every((r:any)=>r.relrowsecurity))
    for (const role of ['anon','authenticated']) {
      await d.exec('set role '+role)
      await assert.rejects(d.query('select * from junction.messages'))
      await d.exec('reset role')
    }
    await call(b, 'save', undefined, { revision:0, save: { xp: 1234, settings:{quality:'Ultra'}, missions:{day:'2027-01-01',progress:{m2:1},claimed:[]} } })
    await assert.rejects(call(b,'save',undefined,{revision:0,save:{}}),/Newer save/)
    const saved = await call(b,'me')
    assert.equal(saved.save.missions.progress.m2,1)
    assert.equal(saved.save.settings,undefined)
    assert.equal(saved.save_revision,1)
    assert.equal((await call(b, 'me')).xp, 0)
    const p = player('a', 'Mallu', 1)
    p.kills = 2
    const gameId = randomUUIDv7()
    await record(
      d,
      { players: [p, player('b', 'Babu', 2)] } as any,
      [
        { id: 'a', user: a },
        { id: 'b', user: b },
      ],
      gameId,
    )
    // Duplicate completion retry with same gameId must NOT double-award XP.
    await record(
      d,
      { players: [p, player('b', 'Babu', 2)] } as any,
      [
        { id: 'a', user: a },
        { id: 'b', user: b },
      ],
      gameId,
    )
    assert.equal((await call(a, 'top'))[0].xp, 110)
    assert.equal((await call(b, 'history'))[0].outcome, 'Defeat')
    assert.equal((await call(a, 'recent'))[0].id, b)
    await call(b, 'privacy')
    assert.equal((await call(a, 'recent')).length, 0)
    await call(b,'privacy')
    await call(c,'block',a)
    assert(!(await call(c,'top')).some((p:any)=>p.id===a))
    assert((await call(b,'top')).some((p:any)=>p.id===a))
    const state = {players:[p, player('b','Babu',2)]} as any
    const members = [{id:'a',user:a},{id:'b',user:b}]
    let queries=0
    const counted = {query: (sql:string,args?:any[])=>{ queries++; return d.query(sql,args) }}
    p.deaths=1
    for(let i=0;i<21;i++) await record(counted,state,members,randomUUIDv7(),new Map([['a',2]]))
    assert.equal(queries,21)
    console.log('21 two-player rounds, SQL calls:',queries)
    assert.equal((await d.query<{n:number}>('select count(*)::int as n from junction.matches')).rows[0].n,40)
    await record(d,state,members,gameId)
    const old = '00000000-0001'+gameId.slice(13)
    await assert.rejects(record(d,state,members,old), /Expired round/)
    const winner=await call(a,'me')
    assert.equal(winner.matches,22)
    assert.equal(winner.deaths,21)
    assert.equal(winner.best_streak,2)
    const retry = randomUUIDv7()
    await assert.rejects(record(d,{players:[{...p,kills:1e12}]} as any,members,retry))
    assert.equal((await d.query('select * from junction.processed_games where game=$1',[retry])).rows.length,0)
    await d.query('delete from auth.users where id=$1', [a])
    assert.equal((await d.query('select * from junction.messages')).rows.length, 0)
  } finally {
    await d.close()
  }
})
