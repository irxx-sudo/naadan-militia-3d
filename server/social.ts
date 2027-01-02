import express from 'express'
import { randomUUID } from 'node:crypto'
import { Pool } from 'pg'
import { createClient } from '@supabase/supabase-js'
import { styleOf } from '../shared/style'
import { nickname } from '../shared/config'
import { result, type State } from '../shared/sim'

type Db = { query: (sql: string, args?: any[]) => Promise<{ rows: any[] }> }
type Identity = { id: string; name: string; level: number; permit?: string }
const tickets = new Map<string, Identity & { until: number }>()
export const active = new Map<
  string,
  { room: string; playing: boolean; open: boolean; host: boolean; connected: boolean }
>()
let db: Db | undefined
const bad = (msg = 'Unavailable'): never => {
  throw new RangeError(msg)
}
export function redeem(ticket: string) {
  if (!ticket) return
  const p = tickets.get(ticket)
  tickets.delete(ticket)
  if (!p || p.until < Date.now() || active.has(p.id)) throw Error('Expired ticket or already connected')
  return p
}
const skin = (n: number) => ([0, 1, 2, 3].includes(n) ? n : 0)
const clean = (s: unknown) =>
  typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f\u202a-\u202e]/g, ' ').trim() : ''
function snapshot(b: any) {
  const s = b.save ?? {}
  const heroes = Array.isArray(s.heroes)
    ? s.heroes
        .slice(0, 24)
        .map((h: any) => ({ name: nickname(h.name), skin: skin(h.skin), style: styleOf(h.style) }))
    : []
  // Personal counters and missions never affect ranked results.
  const local = Object.fromEntries(['xp','played','kills','deaths','best','wins','bestStreak']
    .map(k => [k, Math.max(0, Math.min(1e9, Math.trunc(Number(s.local?.[k]) || 0)))]))
  const m = s.missions
  const missions = /^\d{4}-\d{2}-\d{2}$/.test(m?.day) ? {
    day: m.day,
    progress: Object.fromEntries(['k5','k12','m2','w1','a20','d600','s3'].map(k =>
      [k, Math.max(0, Math.min(1e9, Number(m.progress?.[k]) || 0))])),
    claimed: Array.isArray(m.claimed) ? m.claimed.filter((k: unknown) =>
      typeof k === 'string' && /^(k5|k12|m2|w1|a20|d600|s3)$/.test(k)).slice(0,7) : [],
  } : undefined
  return [
    skin(s.avatar),
    skin(s.skin),
    JSON.stringify({ heroes, style: styleOf(s.style), local, missions }),
  ]
}
// Presence belongs to the single live room process. Never write heartbeats to Postgres.
const onlineUntil = new Map<string, number>()
const counts = new Map<string, number>()
const cooldown = new Map<string, number>()
function throttle(key: string, ms: number) {
  const now = Date.now()
  if ((cooldown.get(key) || 0) > now) bad('Please slow down')
  cooldown.set(key, now + ms)
}
setInterval(() => {
  counts.clear()
  for (const [id, until] of onlineUntil) if (until <= Date.now()) onlineUntil.delete(id)
  for (const [k, v] of cooldown) if (v < Date.now()) cooldown.delete(k)
  for (const [k, v] of tickets) if (v.until < Date.now()) tickets.delete(k)
}, 60000).unref()
// Short-lived leaderboard cache to cut free-tier PostgreSQL reads during busy periods.
const topCache = new Map<string, { at: number; rows: any[] }>()
const TOP_CACHE_MS = 15000

const visible = 'p.id,p.name,p.avatar,p.skin,p.kills,p.matches,p.wins,p.xp'
const pair = '((src=$1 and dst=$2) or (src=$2 and dst=$1))'
function presence(p: any) {
  const a = active.get(p.id)
  p.online = (onlineUntil.get(p.id) || 0) > Date.now()
  p.status = a?.connected ? (a.playing ? 'In match' : 'In lobby') : p.online ? 'Online' : 'Offline'
  if (a?.connected && a.open && p.accepted) p.room = a.room
  return p
}
export async function social(d: Db, u: string, b: any) {
  const v = b.id,
    op = b.op
  const q = async (sql: string, ...args: any[]) => (await d.query(sql, args)).rows
  const one = async (sql: string, ...args: any[]) => (await q(sql, ...args))[0]
  if (op === 'create') {
    const name = clean(b.name)
    if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N}_ -]{2,17}$/u.test(name))
      bad('Choose 3–18 letters, numbers, spaces, _ or -')
    return one(
      'insert into junction.players(id,name,avatar,skin,save) values($1,$2,$3,$4,$5) returning *',
      u,
      name,
      ...snapshot(b),
    )
  }
  if (op === 'me') return (await one('select * from junction.players where id=$1', u)) || null
  if (op === 'save') {
    const saved = await one(
      'update junction.players set avatar=$2,skin=$3,save=$4,save_revision=save_revision+1,updated_at=now() where id=$1 and save_revision=$5 returning save_revision',
      u, ...snapshot(b), b.revision,
    )
    if (!saved) bad('Newer save exists. Reload to use it.')
    return saved
  }
  if (op === 'privacy') {
    const row = await one('update junction.players set hidden=not hidden where id=$1 returning hidden', u)
    topCache.clear()
    return row
  }
  if (op === 'ticket') {
    const p = await one('select id,name,1+xp/500 as level from junction.players where id=$1', u)
    if (!p) bad()
    const ticket = randomUUID()
    const invite = b.room && await one(
      'delete from junction.invites where dst=$1 and room=$2 and expires>now() returning room',
      u,
      b.room || '',
    )
    tickets.set(ticket, { ...p, permit: invite?.room, until: Date.now() + 30000 })
    return { ticket }
  }
  if (op === 'inbox') {
    onlineUntil.set(u, Date.now() + 40000)
    const friends = await q(
      `select ${visible},l.accepted,l.src=$1 as outgoing,
    f.muted, (select count(*)::int from junction.messages where src=p.id and dst=$1 and unread and not coalesce(f.muted,false)) as unread,
    (select max(sent) from junction.messages where src=p.id and dst=$1 or src=$1 and dst=p.id) as latest,
    (select room from junction.invites where dst=$1 and src=p.id and expires>now()) as invite
    from junction.links l join junction.players p on p.id=case when l.dst=$1 then l.src else l.dst end
    left join junction.filters f on f.src=$1 and f.dst=p.id where l.src=$1 or l.dst=$1 order by latest desc nulls last,p.name limit 100`,
      u,
    )
    return {
      friends: friends.map(presence),
      blocked: await q(
        'select p.name,p.id from junction.filters f join junction.players p on p.id=f.dst where f.src=$1 and blocked',
        u,
      ),
    }
  }
  if (op === 'history')
    return q('select * from junction.matches where player=$1 order by played desc limit 20', u)
  if (op === 'top') {
    const cached = topCache.get(u)
    if (cached && Date.now() - cached.at < TOP_CACHE_MS) return cached.rows
    const rows = await q(
      `select ${visible} from junction.players p where p.matches>0 and not hidden and not exists(select 1 from junction.filters where blocked and (src=$1 and dst=p.id or dst=$1 and src=p.id)) order by xp desc,p.name limit 30`,
      u,
    )
    if (topCache.size >= 256) topCache.clear()
    topCache.set(u, { at: Date.now(), rows })
    return rows
  }
  if (['recent', 'search'].includes(op)) {
    const where =
      op === 'recent'
        ? 'p.id<>$1 and p.id in (select a.player from junction.matches a join junction.matches b using(game) where b.player=$1 order by b.played desc limit 80)'
        : '(p.id::text=$2 or strpos(lower(p.name),lower($2))>0)'
    return q(
      `select ${visible} from junction.players p where ${where} and not hidden and not exists(select 1 from junction.filters where blocked and (src=$1 and dst=p.id or dst=$1 and src=p.id)) order by xp desc,p.name limit 30`,
      u,
      ...(op === 'search' ? [clean(b.term).slice(0, 40) || '!'] : []),
    )
  }
  if (!/^[0-9a-f-]{36}$/.test(v) || u === v) bad()
  if (op === 'report') {
    throttle(u + 'report', 10000)
    return q(
      'insert into junction.reports(src,dst,reason) values($1,$2,$3)',
      u,
      v,
      clean(b.text).slice(0, 320),
    )
  }
  if (op === 'block' || op === 'unblock' || op === 'mute') {
    const field = op === 'mute' ? 'muted' : 'blocked'
    await q(
      `with cutoff as (delete from junction.links where ${pair} and $3),
   revoked as (delete from junction.invites where ${pair} and $3)
   insert into junction.filters as f(src,dst,${field}) values($1,$2,$4) on conflict(src,dst) do update set ${field}=${op === 'mute' ? 'not f.muted' : 'excluded.blocked'}`,
      u,
      v,
      op === 'block',
      op !== 'unblock',
    )
    topCache.clear()
    return []
  }
  if (await one('select 1 from junction.filters where blocked and ' + pair, u, v)) bad()
  if (op === 'request') {
    throttle(u + 'request', 1200)
    return q(
      'insert into junction.links(src,dst) select $1,id from junction.players where id=$2 and not hidden on conflict do nothing',
      u,
      v,
    )
  }
  if (op === 'remove')
    return q(
      'with revoked as (delete from junction.invites where ' +
        pair +
        ') delete from junction.links where ' +
        pair,
      u,
      v,
    )
  if (op === 'accept') return q('update junction.links set accepted=true where dst=$1 and src=$2', u, v)
  if (!(await one('select 1 from junction.links where accepted and ' + pair, u, v))) bad('Friends only')
  if (op === 'dismiss') return q('delete from junction.invites where dst=$1 and src=$2', u, v)
  if (op === 'invite') {
    throttle(u + 'invite', 2000)
    const a = active.get(u)
    if (!a?.connected || !a.host || a.playing) return bad('Create a private room first')
    return q(
      `insert into junction.invites values($1,$2,$3,now()+interval '3 minutes') on conflict(src,dst) do update set room=$3, expires=excluded.expires`,
      u,
      v,
      a.room,
    )
  }
  if (op === 'messages') {
    const messages = await q(
      'select * from junction.messages where ' +
        pair +
        " and id<$3 and sent>now()-interval '30 days' order by id desc limit 25",
      u,
      v,
      b.before || '9223372036854775807',
    )
    if (!b.before && messages.length && (messages.length === 25 || messages.some(m => m.dst === u && m.unread)))
      await q(
        'update junction.messages set unread=false where dst=$1 and src=$2 and unread and id<=$3',
        u,
        v,
        messages[0].id,
      )
    return messages.reverse()
  }
  if (op === 'send') {
    throttle(u + 'send', 900)
    const body = clean(b.text)
    if (!body || body.length > 320) bad('Write 1–320 characters')
    if (
      !(await one(
        `insert into junction.messages(src,dst,body) select $1,$2,$3 where not exists(select 1 from junction.messages where src=$1 and dst=$2 and body=$3 and sent>now()-interval '8 seconds') returning id`,
        u,
        v,
        body,
      ))
    )
      bad('Duplicate message')
    return true
  }
  bad()
}
export async function record(
  d: Db | undefined,
  s: State,
  members: { id: string; user?: string }[],
  game: string,
  streaks = new Map<string, number>(),
) {
  if (!d) return
  // Only server-minted round IDs are accepted. The retry window is shorter than retention.
  const age = Date.now() - parseInt(game.slice(0,13).replace('-', ''), 16)
  if (game[14] !== '7' || !Number.isFinite(age) || age < -60000 || age > 86400000) bad('Expired round')
  const rows = members
    .filter((m) => m.user && s.players.some((p) => p.id === m.id))
    .map((m) => {
      const p = s.players.find((p) => p.id === m.id)!
      return { player: m.user, kills: p.kills, deaths: p.deaths, streak: streaks.get(m.id) || 0, outcome: result(s, m.id) }
    })
  if (!rows.length) return
  // One statement commits the guard, scores, counters and pruning together.
  // The statement snapshot sees only previous history, so keep 19 old rows.
  await d.query(
    `with guard as (
      insert into junction.processed_games(game) values($1) on conflict do nothing returning game
    ), incoming as (
      select g.game,x.* from guard g cross join jsonb_to_recordset($2)
        as x(player uuid,kills int,deaths int,streak int,outcome text)
        join junction.players p on p.id=x.player
    ), scores as (
      insert into junction.matches(game,player,kills,deaths,outcome)
        select game,player,kills,deaths,outcome from incoming on conflict do nothing returning *
    ), prune as (
      delete from junction.matches m using scores s where m.player=s.player and m.game in
        (select game from junction.matches where player=s.player order by played desc,game desc offset 19)
    )
    update junction.players p set matches=p.matches+1,kills=p.kills+s.kills,deaths=p.deaths+s.deaths,
      best_streak=greatest(p.best_streak,i.streak),wins=p.wins+(s.outcome='Victory')::int,
      xp=p.xp+30+10*s.kills+60*(s.outcome='Victory')::int
      from scores s join incoming i using(player) where p.id=s.player`,
    [game, JSON.stringify(rows)],
  )
  topCache.clear()
}
export function finish(s: State, m: { id: string; user?: string }[], game: string, streaks: Map<string, number>) {
  void record(db, s, m, game, streaks).catch(() => console.error('Match persistence failed'))
}
export function mountSocial(app: express.Express) {
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key, DATABASE_URL: connectionString } = process.env
  if (!url || !key || !connectionString) return async () => false
  if (new URL(url).protocol !== 'https:' || [...new URL(connectionString).searchParams.keys()].some(k => /^ssl/i.test(k)))
    throw Error('Use HTTPS and the verified TLS database configuration')
  const auth = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
  const pool = (db = new Pool({
    connectionString,
    max: 4,
    statement_timeout: 7000,
    query_timeout: 8000,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
    ssl: { rejectUnauthorized: true, ca: process.env.DATABASE_CA?.replaceAll('\\n', '\n') },
  }))
  pool.on('error', () => console.error('Social database connection error'))
  const sweep = () => {
    pool.query('delete from junction.invites where expires<now()').catch(() => console.error('Invite retention failed'))
    pool
      .query("delete from junction.messages where sent<now()-interval '30 days'")
      .catch(() => console.error('Chat retention failed'))
    pool
      .query("delete from junction.processed_games where recorded_at<now()-interval '90 days'")
      .catch(() => {})
  }
  sweep()
  setInterval(sweep, 3600000).unref()
  app.post('/api/social', express.json({ limit: '32kb' }), async (req, res) => {
    res.set('Cache-Control', 'no-store')
    try {
      const token = req.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
      if (!token) {
        res.sendStatus(401)
        return
      }
      const { data, error } = await auth.auth.getUser(token)
      if (error || !data.user?.email_confirmed_at) {
        res.sendStatus(401)
        return
      }
      const uid = data.user.id
      const bucket = uid + ':' + Math.floor(Date.now() / 1000)
      if ((counts.get(bucket) || 0) >= 12) bad('Too many requests')
      counts.set(bucket, (counts.get(bucket) || 0) + 1)
      if (req.body.op === 'delete') {
        if (active.has(uid) || req.body.id !== uid) bad('Leave the room first')
        const { error } = await auth.auth.admin.deleteUser(uid)
        if (error) bad()
        await pool.query('delete from junction.players where id=$1', [uid])
        topCache.clear()
        onlineUntil.delete(uid)
        res.json(true)
        return
      }
      res.json((await social(pool, uid, req.body)) ?? null)
    } catch (e: any) {
      res
        .status(400)
        .json({
          error:
            e instanceof RangeError
              ? e.message
              : e.code === '23505'
                ? 'Name already taken'
                : 'Account service unavailable',
        })
    }
  })
  let last = 0, probe: Promise<boolean> | undefined
  return () => {
    if (!probe || Date.now() - last > 15000) {
      last = Date.now()
      probe = pool.query('select p.save_revision,g.game from junction.players p, junction.processed_games g limit 0')
        .then(() => true, () => false)
    }
    return probe
  }
}
// Ephemeral room text never enters the match frame or private-message store.
export async function excluded(sender: string | undefined) {
  if (!sender || !db) return new Set<string>()
  const rows = (
    await db.query(
      'select case when src=$1 then dst else src end as id from junction.filters where (dst=$1 and (muted or blocked)) or (src=$1 and blocked)',
      [sender],
    )
  ).rows
  return new Set<string>(rows.map((r) => r.id))
}
