import { names, guns, rules, Player } from '../shared/config'
import { State, ranked } from '../shared/sim'
import { prefs, save, esc, fmt, $ } from './settings'
import { notify } from './hud'

let leader = ''
let signature = ''
let personal = false

export function resetRanks() {
  leader = signature = ''
  personal = false
  $('defeat').replaceChildren()
}

export function table(s: State, id: string) {
  const order = ranked(s),
    place = order.findIndex((p) => p.id === id),
    me = order[place]
  const higher = order[place - 1]
  const needed = higher ? higher.kills - me.kills + Number(higher.deaths <= me.deaths) : 0
  return `<div class="ranking"><strong>#${place + 1} of ${order.length} · ${higher ? needed + ' more to pass ' + esc(higher.name) : 'Top position'}</strong>
 ${me.team ? ' · Blue ' + s.teams[0] + ' / Red ' + s.teams[1] : ''} · ${fmt(s.left)}
 <table class="table"><tr><th>#</th><th>Player</th><th>Hero</th><th>Team</th><th>K</th><th>D</th><th>Score</th></tr>
 ${order.map((p, i) => `<tr class="${i === 0 ? 'leader ' : ''}${p.id === id ? 'local' : ''}"><td>${i + 1}</td><td>${esc(p.name)}${p.bot ? '' : p.id === id ? ' · YOU' : ''}</td><td>${names[p.skin]}</td><td>${['Solo', 'Blue', 'Red'][p.team]}</td><td>${p.kills}</td><td>${p.deaths}</td><td>${p.kills}</td></tr>`).join('')}</table></div>`
}

export interface MatchTelemetry {
  damageDealt: number
  airtime: number
  bestStreak: number
}

export function updateRanks(
  s: State,
  p: Player,
  training: boolean,
  telemetry: MatchTelemetry = { damageDealt: 0, airtime: 0, bestStreak: 0 },
) {
  const top = ranked(s)[0]
  if (!training) {
    if (leader && leader !== top.id && top.kills) notify('NEW LEADER · ' + top.name, 'kill')
    if (p.kills > prefs.best) {
      prefs.best = p.kills
      save()
      if (!personal) notify('PERSONAL BEST · ' + p.kills, 'kill')
      personal = true
    }
  }
  leader = top.id
  const board = document.querySelector('#ui .ranking')
  const el = $('defeat')
  const key = [
    Math.ceil(p.dead),
    Math.ceil(s.left),
    !!board,
    ...s.teams,
    ...s.players.flatMap((o) => [o.id, o.kills, o.deaths]),
  ].join('|')
  if (key !== signature) {
    signature = key
    if (board) board.outerHTML = table(s, p.id)
    if (p.dead) {
      const secs = Math.ceil(p.dead)
      const pct = Math.round((p.dead / rules.respawn) * 100)
      const gunName = guns[p.fatalWeapon]?.name ?? 'Impact'
      const curGun = guns[p.slots[p.slot]?.id]?.name ?? 'Kasavu'
      el.innerHTML = `<section class="defeat-card">
        <div class="defeat-banner">ELIMINATED</div>
        <h3>Eliminated by ${esc(p.killer)} · ${gunName}</h3>
        <div class="respawn-ring" style="--ring:${pct}%">
          <div><small>RESPAWNING IN</small><b>${secs}</b></div>
        </div>
        <div class="defeat-grid">
          <div>${table(s, p.id)}</div>
          <aside class="defeat-stats">
            <h4>Your Stats This Match</h4>
            <dl>
              <dt>Eliminations</dt><dd>${p.kills}</dd>
              <dt>Deaths</dt><dd>${p.deaths}</dd>
              <dt>Damage Dealt</dt><dd>${Math.round(telemetry.damageDealt)}</dd>
              <dt>Jetpack Airtime</dt><dd>${Math.round(telemetry.airtime)}s</dd>
              <dt>Best Streak</dt><dd>${telemetry.bestStreak}</dd>
              <dt>Equipped</dt><dd>${curGun}</dd>
            </dl>
          </aside>
        </div>
        <div class="count"></div>
      </section>`
    } else el.replaceChildren()
  }
  if (p.dead) el.style.setProperty('--count', (p.dead / rules.respawn) * 100 + '%')
}
