import { community, openSocial, closeCommunity } from './community'
import { wardrobe, styleOf } from '../shared/style'
import { presetList, presetDescriptions, normalizePreset } from './graphics'
import {
  enterFullscreen,
  toggleFullscreen,
  isFullscreen,
  isGuideDismissed,
  dismissGuide,
  fullscreenGuideHTML,
  triggerInstallPrompt,
} from './fullscreen'
import {
  dailyMissions,
  ensureMissionState,
  recordMatchMissions,
  achievements,
} from './missions'
import * as layouts from './layout'
import * as lesson from './training'
import * as ranks from './ranks'
import { trace } from '../shared/sim'
import { sight, barrel } from '../shared/aim'
import { notify, meters, resetHud } from './hud'
import { chatWheel, closeWheel, setupWheel } from './wheel'
import { Playback } from './playback'
import { Game, State, FX, ranked, result, same } from '../shared/sim'
import {
  unit,
  player,
  support,
  ai,
  add,
  forward,
  rules,
  names,
  roles,
  pickups,
  guns,
  nickname,
  dist,
  Player,
  Input,
  manifest,
  empty,
  sub,
} from '../shared/config'
import lines from '../shared/dialogues.json'
import { prefs, volume, save, $, esc, mobile, fmt } from './settings'
import * as view from './render'
import * as controls from './input'
import * as net from './network'
import { contact, music, unlock, sound, levels, audioInfo, chime } from './audio'
import { tune } from '../shared/balance'
const lab = location.hash === '#developer-test' && parent !== window
let labConfig: Partial<Record<'Health' | 'Ammunition' | 'Fuel', boolean>> = {}
function upLab() {
  return add(user()?.p || [0, 0, 0], [0, 2, 0])
}
let playback = new Playback()
let game: Game | undefined,
  s: State | undefined,
  id = 'me',
  screen = 'home',
  back = 'home',
  seq = 0,
  queue: Input[] = [],
  timer = 0,
  chatAt = 0,
  acc = 0,
  drag = -1,
  lastX = 0,
  prev = 0,
  won = '',
  stats = '',
  settingsTab = 'graphics',
  heroTab: 'default' | 'custom' = 'default',
  tourStep = -1,
  matchDamage = 0,
  matchAirtime = 0,
  matchStreak = 0,
  matchBestStreak = 0,
  roomOptions = { max: 8, recover: true, fill: false, teams: false }
const ui = $('ui')
document.body.classList.toggle('touch', mobile)
const live = () => screen === 'play' && !user()?.dead
const user = () => s?.players.find((p) => p.id === id)
function note(text: string) {
  if (!$('hud').hidden) return void notify(text)
  $('note').textContent = text
  clearTimeout(timer)
  timer = window.setTimeout(() => ($('note').textContent = ''), 3000)
}
function btn(act: string, text: string, primary = false, extra = '') {
  return (
    '<button data-act="' +
    act +
    '" class="' +
    (primary ? 'primary' : '') +
    '" ' +
    extra +
    '>' +
    text +
    '</button>'
  )
}
const chars = (i: number) => '<img alt="" src="/art/' + manifest.characters[i] + '.webp">'
const level = () => 1 + Math.floor(prefs.xp / 500)
function panel(title: string, body: string, left = false) {
  const html =
    '<div class="panel ' +
    (left ? 'left' : '') +
    '"><header><small>NAADAN MILITIA &nbsp; / &nbsp; 3D</small>' +
    btn('back', '×', false, 'aria-label="Back"') +
    '</header><h2>' +
    title +
    '</h2>' +
    body +
    '</div>'
  return left ? html : '<div class="scrim">' + html + '</div>'
}
function field(label: string, code: string) {
  return '<label class="field">' + '<span>' + label + '</span>' + code + '</label>'
}
function setting(label: string, key: keyof typeof prefs, min = 0, max = 1) {
  const k = prefs[key]
  return field(
    label,
    typeof k === 'boolean'
      ? '<input type="checkbox" data-set="' + key + '" ' + (k ? 'checked' : '') + '>'
      : '<input type="range" data-set="' +
          key +
          '" min="' +
          min +
          '" max="' +
          max +
          '" value="' +
          k +
          '" step=".05">',
  )
}
function select(label: string, key: string, list: string[], v: number) {
  return field(
    label,
    '<select data-set="' +
      key +
      '">' +
      list
        .map((a, i) => '<option value="' + i + '" ' + (i === v ? 'selected' : '') + '>' + a + '</option>')
        .join('') +
      '</select>',
  )
}
const quality = presetList
prefs.quality = normalizePreset(prefs.quality)
const tourStops = [
  { sel: '.queue .primary', title: 'Play Match', text: 'Tap Play to jump into a quick match, private room or offline bot battle.' },
  { sel: '[data-act="characters"]', title: 'Heroes & Creator', text: 'Switch between all four original Kerala heroes or open Create Your Hero.' },
  { sel: '[data-act="arsenal"]', title: 'Arsenal', text: 'Inspect all eight weapons, damage stats, shields and jetpack pickups.' },
  { sel: '[data-act="friends"]', title: 'Friends & Social', text: 'Add friends, invite them to your squad lobby and send private messages.' },
  { sel: '[data-act="missions"]', title: 'Missions & Ranks', text: 'Track real daily missions, achievements and lifetime stats.' },
  { sel: '[data-act="settings"]', title: 'Graphics & Controls', text: 'Tune Recommended adaptive graphics, audio output and customizable mobile controls.' },
]
const packs = ['Brass kettle', 'Coconut thrusters', 'Bus exhaust', 'Aero rockets']
const outfits = [
  'Checked lungi and tea apron',
  'Ivory kasavu sari and round glasses',
  'Khaki uniform and aviators',
  'Sevens jersey and white headband',
]
const categories = [
  'Assault blaster',
  'Carbine',
  'Shotgun',
  'Mortar launcher',
  'Sniper',
  'Knife',
  'Combat shield',
  'Sonic cannon',
]
const modes = ['8-player free-for-all', 'Team deathmatch', 'Offline bot battle']
let mode = 0,
  weapon = 0,
  page = 0
function icon(path: string) {
  return '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + path + '"/></svg>'
}
const crown = icon('M3 6l5 5 4-7 4 7 5-5-2 12H5z M6 21h12')
const profile = () =>
  chars(prefs.avatar < 0 ? prefs.skin : prefs.avatar) +
  '<div>' +
  esc(prefs.name) +
  '<small>LV ' +
  level() +
  ' &nbsp; · &nbsp; ' +
  prefs.xp +
  ' XP</small></div>'
function home() {
  const i = prefs.skin
  const gfxBanner =
    !prefs.gfxNoticeShown &&
    prefs.quality === 'High' &&
    (view.deviceInfo.isApple || view.deviceInfo.isDesktop) &&
    tourStep < 0
      ? `<div class="lobby-tour gfx-onboard" role="status">
          <small>ENHANCED GRAPHICS ACTIVE</small>
          <p>Enjoy enhanced graphics! If you experience lag, heating or reduced performance, switch to Recommended in Settings &gt; Graphics for a smoother experience.</p>
          <div class="row">
            ${btn('gfxNoticeOk', 'Got It', true)}
            ${btn('gfxNoticeOpen', 'Open Graphics Settings')}
          </div>
        </div>`
      : ''
  const tour =
    tourStep >= 0 && tourStep < tourStops.length
      ? `<div class="lobby-tour" role="dialog" aria-label="Lobby guide">
          <small>LOBBY TOUR · ${tourStep + 1} / ${tourStops.length}</small>
          <h3>${tourStops[tourStep].title}</h3>
          <p>${tourStops[tourStep].text}</p>
          <div class="row">
            ${btn('tourSkip', 'Skip')}
            ${tourStep > 0 ? btn('tourBack', 'Back') : ''}
            ${btn('tourNext', tourStep === tourStops.length - 1 ? 'Done' : 'Next', true)}
          </div>
        </div>`
      : ''
  return `<section class="home">
 <nav><img class="brand" src="/art/logo.webp" alt="Naadan Militia 3D">
 <div class="tabs">${btn('home', 'Play')}${btn('characters', 'Heroes')}${btn('arsenal', 'Arsenal')}${btn('friends', 'Friends')}${btn('missions', 'Missions')}${btn('top', 'Leaderboard')}</div>
 <div class="tools">${btn('profile', profile())}${btn('settings', icon('M2 6h5m5 0h10M2 12h12m5 0h3M2 18h5m5 0h10M7 4h5v4H7zM14 10h5v4h-5zM7 16h5v4H7z'), false, 'aria-label="Settings"')}${btn('fullscreen', icon('M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'), false, 'aria-label="Fullscreen"')}</div></nav>
 <aside class="party glass"><h4>Party lobby <span>1 / 8</span></h4>
 <div class="member">${crown}${chars(i)}<div>${esc(prefs.name)}<small>Ready</small></div></div>
 ${btn('rooms', '＋ &nbsp; Invite friends')}
 <div class="party-mini">${btn('joinDialog', 'Join code')}${btn('map', 'Map')}${btn('fsGuide', 'Fullscreen')}</div></aside>
 <aside class="career glass"><h4>Player stats <span>LV ${level()}</span></h4>
 <div>${['Matches', 'Wins', 'Eliminations'].map((v, j) => '<div>' + [prefs.played, prefs.wins, prefs.kills][j] + '<small>' + v + '</small></div>').join('')}</div>
 <progress value="${prefs.xp % 500}" max="500"></progress><small>${500 - (prefs.xp % 500)} XP to next level</small></aside>
 <section class="queue glass">${btn('playMode', 'Play · ' + modes[mode], true)}
 <div>${btn('quick', 'Quick match')}${btn('rooms', 'Create room')}${btn('joinDialog', 'Join room')}${btn('offline', 'Offline battle')}</div>
 <small>Naadan Junction &nbsp; • &nbsp; ${mode === 1 ? 'Private room' : mode === 0 ? 'Public matchmaking' : 'Local match'} &nbsp; • &nbsp; V1.6.1 PUBLIC BETA</small></section>
 <aside class="cards">
 <section class="glass"><h4>Current hero</h4><div class="chosen">${chars(i)}<div>${names[i]}<small>${roles[i]}</small><strong>${packs[i]}</strong></div></div>
 ${btn('characters', 'Change hero', true)}</section>
 <section class="glass"><h4>Weapons</h4><div class="guns">${[0, 1].map((w) => btn('gear' + w, '<img alt="" src="' + view.thumbs[w] + '">' + guns[w].name)).join('')}</div>${btn('arsenal', 'Open arsenal', true)}</section>
 <section class="glass"><h4>Game mode</h4><div class="modes">${modes.map((v, j) => btn('pick' + j, '<img alt="" src="' + view.scenes[j] + '">' + v, mode === j, 'aria-pressed="' + (mode === j) + '"')).join('')}</div></section>
 </aside>${tour}${gfxBanner}</section>`
}
function arsenal() {
  const g = guns[weapon]
  return panel(
    'Arsenal',
    '<div class="catalog">' +
      guns
        .map((g, i) => btn('gear' + i, '<img src="' + view.thumbs[i] + '" alt="">' + g.name, i === weapon))
        .join('') +
      '</div><h3>' +
      g.name +
      ' ' +
      categories[weapon] +
      '</h3>' +
      (weapon === 6
        ? field('Shield capacity', '80') + field('Damage absorbed', '50% frontal')
        : field('Damage', g.dmg + (weapon === 2 ? ' × 8 pellets' : '')) +
          field('Fire interval', Number(g.rate.toFixed(3)) + ' s') +
          field('Range', g.range + ' m') +
          (g.cap ? field('Magazine / reload', g.cap + ' rounds · ' + g.reload + ' s') : '')) +
      '<p>' +
      (weapon < 2 ? 'Starting equipment' : weapon === 5 ? 'Melee action' : 'Arena pickup') +
      ' · Drag to rotate</p>' +
      btn('home', 'Done', true),
    true,
  )
}
function table() {
  return s ? ranks.table(s, id) : ''
}
function lobbyUI() {
  const l = net.lobby
  if (!l || net.status !== 'Connected') return panel(net.status + '…', btn('exit', 'Cancel'))
  const host = l.host === net.room?.sessionId
  const canSearch =
    host &&
    !l.restricted &&
    l.members.length < l.max &&
    l.members.length <= 4 &&
    (!l.teams || l.members.length * 2 <= l.max) &&
    l.members.every((p) => p.connected && (p.ready || p.id === l.host))
  if (l.searching)
    return panel(
      l.teams ? 'Squad deathmatch' : 'Village brawl',
      '<h3>' +
        (l.countdown ? 'Starting in ' + l.countdown : 'Finding opponents…') +
        '</h3><p>' +
        l.members.map((p) => esc(p.name) + (p.challenger ? ' · Quick match' : ' · Squad')).join('<br>') +
        '</p>' +
        (host ? btn('cancelSearch', 'Cancel search', true) : btn('exit', 'Leave queue')),
      true,
    )
  return panel(
    l.private ? 'Room <em>' + l.code + '</em>' : 'Quick match',
    '<p>Connected · ' +
      l.members.length +
      ' / ' +
      l.max +
      ' · ' +
      (l.teams ? 'Team deathmatch' : 'Free for all') +
      '</p><div class="stack">' +
      l.members
        .map(
          (p) =>
            '<div class="pill">' +
            chars(p.skin) +
            '<div>' +
            esc(p.name) +
            '<br><small>' +
            names[p.skin] +
            (p.level ? ' · LV ' + p.level : ' · Guest') +
            '</small></div><small style="margin-left:auto">' +
            (!p.connected ? 'Reconnecting' : p.id === l.host ? 'Host' : p.ready ? 'Ready' : 'Joined') +
            '</small>' +
            (l.private && host && p.id !== l.host && p.connected
              ? btn('leader-' + p.id, 'Lead') + btn('kick-' + p.id, 'Kick')
              : '') +
            '</div>',
        )
        .join('') +
      '</div>' +
      (l.private
        ? '<p>' +
          (l.max - l.members.length) +
          ' open slots · Recovery ' +
          (l.recover ? 'on' : 'off') +
          '</p><div class="row">' +
          btn('copy', 'Copy code') +
          btn('shareWhatsApp', 'Share invite') +
          (host
            ? btn(
                'start',
                'Start match',
                true,
                l.members.every((p) => p.connected && (p.ready || p.id === l.host)) &&
                  (l.fill || l.members.length >= 2)
                  ? ''
                  : 'disabled',
              )
            : btn(
                'ready',
                l.members.find((m) => m.id === net.room?.sessionId)?.ready ? 'Unready' : 'Ready',
                true,
              )) +
          '</div><div class="row">' +
          (host
            ? btn('mode', l.teams ? 'Team' : 'Solo') +
              btn('limit', 'Max ' + l.max) +
              btn('fill', l.fill ? 'Fill bots' : 'No bots') +
              btn('recover', l.recover ? 'Recovery on' : 'Recovery off')
            : '') +
          '</div><p>' +
          (canSearch ? btn('search', 'Open room to quick match') + '<br>' : '') +
          (l.fill ? 'BOT slots to fill · ' + (l.max - l.members.length) : 'Waiting for players to ready up') +
          '</p>'
        : '<h3 style="margin-top:16px">' +
          (l.countdown ? 'Starting in ' + l.countdown : 'Waiting for another player…') +
          '</h3>') +
      '<div class="row">' +
      btn('exit', 'Leave room') +
      (l.private
        ? btn('characters', 'Heroes') +
          btn('squad', 'Squad chat') +
          btn('friends', 'Friends') +
          (host && document.body.dataset.account
            ? btn('privacy', l.restricted ? 'Invite only' : 'Joinable')
            : '')
        : '') +
      '</div>',
    true,
  )
}
function show(next: string) {
  if (screen === 'chat' && next !== 'chat') closeWheel()
  view.fitting.active = next === 'creator'
  if (next === 'play' || next === 'home') closeCommunity()
  screen = next
  document.body.dataset.screen = next
  view.inspect(next === 'arsenal' ? weapon : -1)
  drag = -1
  const gameUI = !!s && next !== 'results'
  document.body.classList.toggle('play', gameUI)
  $('hud').hidden = !gameUI || !['play', 'scores', 'chat'].includes(next)
  if (next === 'layout') {
    $('hud').hidden = false
    if (!s) meters(player('preview', prefs.name, prefs.skin), view.thumbs)
    $('use').hidden = false
  }
  if (!live()) {
    controls.clear()
    if (document.pointerLockElement && next !== 'chat') document.exitPointerLock?.()
  }
  let html = ''
  switch (next) {
    case 'welcome':
      html = panel(
        'Welcome to Naadan Junction',
        '<p>Learn movement, aim, fire, reloading and flight in five steps. Land to refill fuel. After depletion release thrust through cooldown.</p><div class="row">' +
          btn('tutorial', 'Start tutorial', true) +
          btn('skipWelcome', 'Skip') +
          '</div>',
      )
      break
    case 'practiceOffer':
      html = panel(
        'Ready for a practice match?',
        '<p>75 seconds against two beginner bots. Practice won’t change your stats. After practice, open Heroes to equip a character or Create your hero to save a look. In Friends search by name, add a friend and accept requests. Create a room, invite friends, open Squad chat and ready up. The host starts the match.</p><div class="row">' +
          btn('practice', 'Start practice', true) +
          btn('graduate', 'Skip') +
          '</div>',
      )
      break
    case 'graduate':
      html = panel(
        'Training complete',
        '<div class="stack">' +
          btn('offline', 'Play offline', true) +
          btn('quick', 'Play online') +
          btn('tutorial', 'Replay training') +
          btn('home', 'Main menu') +
          '</div>',
      )
      break
    case 'mapping':
      html = panel('Keyboard controls', layouts.mapping() + btn('back', 'Done', true))
      break
    case 'layout':
      html = layouts.editor()
      break
    case 'home':
      html = home()
      break
    case 'map':
      html = panel(
        'Naadan Junction',
        '<img class="overview" src="' +
          view.overview +
          '" alt="Top view of Naadan Junction"><p>Kerala village · 120 × 120 m · Up to 8 players</p>' +
          btn('home', 'Done', true),
      )
      break
    case 'arsenal':
      html = arsenal()
      break
    case 'joinDialog':
      html = panel(
        'Join room',
        field(
          'Room code',
          '<input id="code" maxlength="6" placeholder="ABC123" autocapitalize="characters">',
        ) + btn('join', 'Join room', true),
      )
      break
    case 'creator': {
      const fit = view.fitting
      html = panel(
        'Create your hero',
        '<div class="fitting">' +
          field(
            'Name',
            '<input id="heroName" maxlength="18" value="' + esc(draftName).replaceAll('"', '&quot;') + '">',
          ) +
          field(
            'Preview',
            '<select id="previewAnim">' +
              ['Idle', 'Walk', 'Run', 'Jetpack_Fly', 'Aim', 'Reload']
                .map((a) => '<option ' + (a === fit.anim ? 'selected' : '') + '>' + a + '</option>')
                .join('') +
              '</select>',
          ) +
          field(
            'Zoom',
            '<input id="heroZoom" type="range" min=".85" max="1.45" step=".05" value="' + fit.zoom + '">',
          ) +
          '<small>Drag the hero to rotate</small>' +
          wardrobe
            .map(([label, ...opts], i) =>
              field(
                label,
                '<select data-part="' +
                  i +
                  '">' +
                  opts
                    .map(
                      (v, j) =>
                        '<option value="' +
                        j +
                        '" ' +
                        (j === (fit.style[i] || 0) ? 'selected' : '') +
                        '>' +
                        v +
                        '</option>',
                    )
                    .join('') +
                  '</select>',
              ),
            )
            .join('') +
          '</div><div class="row tailor">' +
          btn('randomHero', 'Randomize') +
          btn('resetHero', 'Reset') +
          btn('storeHero', 'Save hero') +
          btn('saveHero', 'Save & equip', true) +
          btn('back', 'Cancel') +
          '</div>',
        true,
      )
      break
    }
    case 'fsGuide':
      html = fullscreenGuideHTML()
      break
    case 'missions': {
      prefs.missions = ensureMissionState(prefs.missions)
      const list = dailyMissions()
      html = panel(
        'Missions & Achievements',
        `<h3>Daily Missions · ${prefs.missions.day}</h3><div class="mission-list">${list
          .map((m) => {
            const cur = Math.min(m.goal, prefs.missions!.progress[m.id] || 0)
            const done = cur >= m.goal
            const claimed = prefs.missions!.claimed.includes(m.id)
            return `<article class="mission-card ${done ? 'ready' : ''}"><div><strong>${m.title}</strong><small>${m.desc}</small><progress value="${cur}" max="${m.goal}"></progress><small>${cur} / ${m.goal} · +${m.xp} XP</small></div>${
              claimed
                ? '<span class="badge-done">Claimed</span>'
                : done
                  ? btn('claim-' + m.id, 'Claim', true)
                  : '<span class="badge-prog">' + Math.round((cur / m.goal) * 100) + '%</span>'
            }</article>`
          })
          .join('')}</div><h3>Achievements</h3><div class="ach-grid">${achievements
          .map((a) => {
            const unlocked = a.check(prefs)
            return `<div class="ach-card ${unlocked ? 'unlocked' : ''}"><b>${unlocked ? '✓' : '○'} ${a.title}</b><small>${a.desc}</small></div>`
          })
          .join('')}</div><div class="row">${btn('home', 'Done', true)}</div>`,
      )
      break
    }
    case 'characters':
      html = panel(
        'Heroes Gallery',
        `<div class="hero-tabs">${btn('heroTab-default', 'Default Heroes', heroTab === 'default')}${btn('heroTab-custom', 'Custom Heroes (' + prefs.heroes.length + ')', heroTab === 'custom')}</div>` +
          (heroTab === 'default'
            ? '<div class="roster stack">' +
              names
                .map((n, i) =>
                  btn(
                    'skin' + i,
                    chars(i) +
                      '<div>' +
                      n +
                      '<br><small>' +
                      roles[i] +
                      ' · ' +
                      packs[i] +
                      '</small></div>' +
                      (prefs.skin === i && !prefs.style.length ? ' ✓ Equipped' : 'Equip'),
                    prefs.skin === i && !prefs.style.length,
                  ),
                )
                .join('') +
              '</div>'
            : prefs.heroes.length
              ? '<div class="stack">' +
                prefs.heroes
                  .map(
                    (h, i) =>
                      '<div class="row custom">' +
                      chars(h.skin) +
                      btn('wear-' + i, esc(h.name) + ' · Equip') +
                      btn('edit-' + i, 'Edit') +
                      btn('delete-' + i, 'Delete') +
                      '</div>',
                  )
                  .join('') +
                '</div>'
              : '<p>No custom heroes saved yet. Create one below using the original rigged outfits.</p>') +
          '<button class="create-hero-card" data-act="creator"><strong>＋ CREATE YOUR HERO</strong><small>Customize face, hair, mundu, accessories &amp; jetpack</small></button>' +
          '<div class="row">' +
          btn('home', 'Confirm', true) +
          '</div><p>' +
          outfits[prefs.skin] +
          ' · ' +
          packs[prefs.skin] +
          '<br>Drag the 3D hero to inspect from every angle.</p>',
        true,
      )
      break
    case 'profile': {
      const kd = prefs.deaths > 0 ? (prefs.kills / prefs.deaths).toFixed(2) : String(prefs.kills)
      html = panel(
        'Local profile',
        field('Nickname', '<input id="nickname" maxlength="18" value="' + esc(prefs.name) + '">') +
          '<p>Level ' +
          level() +
          ' · ' +
          prefs.xp +
          ' XP · Guest stats stay on this device. Sign in to sync permanent online stats &amp; rankings.</p>' +
          [
            ['Matches played', prefs.played],
            ['Wins', prefs.wins],
            ['Eliminations', prefs.kills],
            ['Deaths', prefs.deaths],
            ['K/D ratio', kd],
            ['Best streak', prefs.bestStreak || 0],
            ['Best eliminations in a match', prefs.best],
          ]
            .map(([a, val]) => field(String(a), String(val)))
            .join('') +
          '<div class="row">' +
          btn('save', 'Save profile', true) +
          btn('account', 'Online account') +
          '</div>',
      )
      break
    }
    case 'offline':
      html = panel(
        'Offline battle',
        select(
          'Bot opponents',
          'bots',
          Array.from({ length: 7 }, (_, i) => String(i + 1)),
          prefs.bots - 1,
        ) +
          select('Difficulty', 'difficulty', ['Easy', 'Normal', 'Hard'], prefs.difficulty) +
          setting('Team deathmatch', 'team') +
          setting('Health recovery after 6 seconds', 'recovery') +
          '<p>Five minutes at Naadan Junction. Collect gear and reach the roofs with your jetpack.</p><div class="row">' +
          btn('help', 'Controls') +
          btn('launch', 'Play offline', true) +
          '</div>',
      )
      break
    case 'help':
      html = panel(
        'Controls',
        '<p>' +
          (mobile
            ? (layouts.combined()
                ? 'Drag MOVE lightly to walk or farther to run. Push above the top rim for 0.3s to fly. Steer, then release to descend. '
                : 'Move with the stick and hold Jet to fly. ') +
              'Swipe to look. Hold Fire and drag to track. Tap Aim for scope and ⇄ to switch shoulders. Tap Chat for Malayalam calls.'
            : 'WASD moves, Shift sprints, C crouches, Space flies and B jumps. Move the pointer to look. F, J or click fires. K or right click aims. V swaps shoulders. Hold N and drag for free look. L reloads, 8 / 9 select, I swaps, U takes gear, H uses the knife and O guards with a shield. M opens chat, arrows choose, Enter sends. Tab shows scores. Esc pauses.') +
          '<br>Gentle tracking helps near visible enemies. You control firing. Release flight after depletion and start a new gesture after eight seconds.' +
          '</p><p>Collect supplies on the road. Land to recharge fuel. Stand on a green pad to launch.</p>' +
          btn('back', 'Got it', true),
      )
      break
    case 'rooms':
      html = panel(
        'Private room',
        '<div class="stack">' +
          btn('create', roomOptions.teams ? 'Create team room' : 'Create room', true) +
          field(
            'Join by code',
            '<input id="code" maxlength="6" placeholder="ABC123" autocapitalize="characters">',
          ) +
          btn('join', 'Join room') +
          '</div>',
      )
      break
    case 'lobby':
      html = lobbyUI()
      break
    case 'pause':
      html = panel(
        game ? 'Paused' : 'Online match continues',
        '<div class="stack">' +
          btn('resume', 'Resume', true) +
          (lesson.stage >= 0 && lesson.stage < 5
            ? btn('repeatStage', 'Restart step') + btn('nextStage', 'Skip step')
            : '') +
          btn('settings', 'Settings') +
          btn('help', 'Controls') +
          btn('scores', 'Scoreboard') +
          btn('exit', 'Leave match') +
          '</div>',
      )
      break
    case 'scores':
      html = panel('Scoreboard', table() + '<div class="row">' + btn('resume', 'Resume') + '</div>')
      break
    case 'results':
      html = panel(
        won,
        '<p>' +
          stats +
          '</p>' +
          table() +
          '<div class="row">' +
          btn('exit', 'Main menu') +
          (!game ? btn('recent', 'Add players') : '') +
          (net.lobby?.members.find((m) => m.id === id)?.challenger
            ? ''
            : btn(game ? 'launch' : 'lobby', game ? 'Rematch' : 'Return to lobby', true)) +
          '</div>',
      )
      break
    case 'chat':
      html = chatWheel(page)
      break
    case 'settings': {
      const gt = view.graphicsTelemetry()
      const tabs = [
        ['graphics', 'Graphics'],
        ['controls', 'Controls'],
        ['audio', 'Audio'],
        ['about', 'About'],
      ]
      const body =
        settingsTab === 'graphics'
          ? `<div class="gfx-status">Preset: <b>${prefs.quality}</b> (Active: <b>${gt.activePreset}</b>) · Recommended: <b>${gt.recommended}</b> · Workload: <b>${gt.workload}</b><br><small>${presetDescriptions[normalizePreset(prefs.quality)]} · ${gt.method} · ${gt.webgl2 ? 'WebGL2' : 'WebGL1'} · Scale ${gt.dpr}× · Measured Avg ${gt.avgFps} FPS (p95 ${gt.p95Ms} ms)</small></div>` +
            select('Graphics preset', 'quality', quality, Math.max(0, quality.indexOf(normalizePreset(prefs.quality)))) +
            setting('Battery saver mode', 'batterySaver') +
            select('Frame-rate limit', 'frameMode', ['60 FPS', '30 FPS', '45 FPS', 'Recommended', '90 FPS / Max'], prefs.frameMode) +
            setting('Render resolution', 'resolution', 0.5, 1.2) +
            select('Texture quality', 'textureLevel', ['Low', 'Medium', 'High'], prefs.textureLevel) +
            select('Shadow quality', 'shadowLevel', ['Off', 'Low', 'Medium', 'High'], prefs.shadowLevel) +
            select('Effects quality', 'effectsLevel', ['Low', 'Medium', 'High'], prefs.effectsLevel) +
            setting('Anti-aliasing (reload to apply)', 'aa') +
            setting('Environmental animation', 'environment') +
            select('Village mood', 'envMood', ['Sunny Kerala', 'Golden Evening', 'Monsoon Mist'], prefs.envMood) +
            setting('Reduced motion', 'reducedMotion')
          : settingsTab === 'controls'
            ? (!s ? btn('tutorial', 'Replay tutorial') : '') +
              select('Desktop mode', 'desktop', ['Mouse + keyboard', 'Trackpad + keyboard', 'Keyboard only'], prefs.desktop) +
              btn('mapping', 'Keyboard controls') +
              select('Mobile layout', 'touchMode', ['Simple · Two thumbs', 'Advanced · Three fingers', 'Custom · Four fingers'], prefs.touchMode) +
              btn('layout', 'Customize HUD layout') +
              setting('Left-handed layout', 'leftHand') +
              setting('Floating joystick', 'floating') +
              setting('Left-side fire button', 'leftFire') +
              setting('Advanced combined flight', 'dualJet') +
              setting('Stick sensitivity', 'stickGain', 0.4, 2) +
              setting('Dead zone', 'deadzone', 0, 0.4) +
              '<h3>Two-thumb options</h3>' +
              setting('Auto-reload', 'autoLoad') +
              setting('Auto-collect supplies', 'autoSupply') +
              setting('Auto-take weapons', 'autoTake') +
              '<h3>Aim & Camera</h3>' +
              setting('Intelligent aim assist', 'assist') +
              (mobile && 'DeviceOrientationEvent' in window ? setting('Gyroscope aiming', 'gyro') : '') +
              setting('Focused sensitivity', 'focusGain', 0.25, 2) +
              setting('Scope sensitivity', 'scopeGain', 0.2, 2) +
              setting('Mouse horizontal', 'mouse', 0.2, 3) +
              setting('Mouse vertical', 'vertical', 0.2, 3) +
              setting('Keyboard look', 'keys', 0.2, 3) +
              setting('Touch horizontal', 'touch', 0.2, 3) +
              setting('Touch vertical', 'touchY', 0.2, 3) +
              setting('Camera shake', 'shake') +
              setting('Crosshair size', 'reticleSize', 0.55, 1.8) +
              setting('Crosshair opacity', 'reticleOpacity', 0.25, 1) +
              setting('Control inset', 'inset', 0, 1) +
              setting('Control size', 'size', 0.8, 1.24) +
              setting('Control opacity', 'opacity', 0.3, 1)
            : settingsTab === 'audio'
              ? select('Audio output', 'audioOutput', ['Stereo headphones', 'Mobile speaker', 'Bluetooth audio'], prefs.audioOutput) +
                select('Dynamic range', 'audioRange', ['Studio', 'Balanced', 'Night'], prefs.audioRange) +
                setting('Mute when minimized', 'muteHidden') +
                '<h3>Volume Controls</h3>' +
                Object.keys(volume)
                  .map((k, i) =>
                    setting(
                      [
                        'Master',
                        'Main menu music',
                        'Gameplay music',
                        'Combat & weapons',
                        'Village ambience',
                        'Malayalam voices',
                        'Interface',
                        'Footsteps & jetpack',
                      ][i],
                      k as keyof typeof volume,
                    ),
                  )
                  .join('')
              : `<div class="about-box">
                  <h3>Naadan Militia 3D · V1.6.1 Public Beta</h3>
                  <p>Developer: <b>Kappa Interactive</b> · Web Public Beta (not yet on Google Play or App Store)</p>
                  <p>Multiplayer status: <b>${net.status}</b> · Fixed 30 Hz authoritative simulation decoupled from rendering FPS. Graphics never affect combat damage, hitboxes, or fairness.</p>
                  <p>Privacy: Guest progress and device graphics settings stay local. When accounts are enabled, Supabase stores only essential profile, friends, limited private messages (30-day retention), and recent match summaries (last 20).</p>
                  <div class="row">${btn('fsGuide', 'Fullscreen & Install Guide')}${!s ? btn('startTour', 'Replay Lobby Tour') : ''}</div>
                  <div class="row">${btn('reportBug', 'Report a Bug / Feedback')}${!s ? btn('tutorial', 'Replay Training Ground') : ''}</div>
                </div>`
      html = panel(
        'Settings',
        `<div class="settings-tabs">${tabs.map(([id, label]) => btn('stab-' + id, label, settingsTab === id)).join('')}</div>` +
          body +
          '<div class="row">' +
          btn('back', 'Done', true) +
          '</div>',
      )
      break
    }
  }
  ui.innerHTML = html
  document.querySelectorAll('.tour-spot').forEach((el) => el.classList.remove('tour-spot'))
  if (next === 'home' && tourStep >= 0 && tourStep < tourStops.length) {
    ui.querySelector(tourStops[tourStep].sel)?.classList.add('tour-spot')
  }
  layouts.layout()
  if (prefs.desktop === 2 && !mobile && next !== 'chat')
    (ui.querySelector<HTMLElement>('.primary') ?? ui.querySelector<HTMLElement>('button'))?.focus()
}
function apply() {
  document.body.style.setProperty('--size', String(prefs.size))
  document.body.style.setProperty('--opacity', String(prefs.opacity))
  document.body.style.setProperty('--inset', prefs.inset * 4 + 'vw')
  document.body.style.setProperty('--rs', String(prefs.reticleSize))
  document.body.style.setProperty('--ro', String(prefs.reticleOpacity))
  layouts.layout()
  levels()
  save()
}
ui.oninput = (e) => {
  const input = e.target as HTMLInputElement,
    k = input.dataset.set
  if (input.dataset.part) {
    const a = [...view.fitting.style]
    a[+input.dataset.part] = +input.value
    view.fitting.style = a
    return
  }
  if (input.id === 'heroName') draftName = input.value
  if (input.id === 'previewAnim') view.fitting.anim = input.value
  if (input.id === 'heroZoom') view.fitting.zoom = +input.value
  if (!k) return
  Object.assign(prefs, {
    [k]:
      k === 'quality'
        ? quality[+input.value]
        : k === 'bots'
          ? +input.value + 1
          : input.type === 'checkbox'
            ? input.checked
            : +input.value,
  })
  if (
    ['quality', 'batterySaver', 'resolution', 'shadows', 'shadowLevel', 'textures', 'textureLevel', 'effectsLevel', 'envMood'].includes(k)
  )
    view.graphics()
  if (k === 'gyro' && prefs.gyro) controls.enableTilt()
  if (['audioOutput', 'audioRange'].includes(k)) levels()
  apply()
}
function offline() {
  if (!lab) void enterFullscreen()
  reset()
  id = 'me'
  game = new Game(view.phys, prefs.team, prefs.difficulty, prefs.recovery)
  const p = game.add(id, prefs.name, prefs.skin)
  p.style = prefs.style
  game.fill(prefs.bots)
  s = game.s
  controls.look(p.yaw, -0.09)
  show('play')
  music(true)
}
function onboard() {
  prefs.onboarded = true
  save()
}
function train(n: number) {
  reset()
  id = 'me'
  game = new Game(view.phys, false, 0, n === 5)
  const p = game.add(id, prefs.name, prefs.skin)
  p.style = prefs.style
  s = game.s
  document.body.classList.toggle('inLesson', n < 5)
  lesson.start(game, p, n)
  controls.look(p.yaw, n === 1 ? 0.12 : -0.07)
  show('play')
  music(true)
}
function advance() {
  if (lesson.stage < 4) return train(lesson.stage + 1)
  onboard()
  reset()
  music(false)
  show('practiceOffer')
}
function reset() {
  controls.clear()
  document.body.classList.remove('inLesson')
  lesson.stop()
  ranks.resetRanks()
  view.resetScene()
  playback = new Playback()
  queue = []
  game = undefined
  s = undefined
  seq = 0
  acc = 0
  chatAt = 0
  resetHud()
  lastHud = -Infinity
  matchDamage = 0
  matchAirtime = 0
  matchStreak = 0
  matchBestStreak = 0
  $('note').textContent = ''
}
function end() {
  if (lab) return exit()
  if (lesson.stage === 5) {
    reset()
    music(false)
    return show('graduate')
  }
  const p = user()!
  won = result(s!, id)
  const xp = 30 + 10 * p.kills + (won === 'Victory' ? 60 : 0)
  prefs.xp += xp
  prefs.played++
  prefs.kills += p.kills
  prefs.deaths += p.deaths
  prefs.totalDamage = Math.round((prefs.totalDamage || 0) + matchDamage)
  prefs.totalAirtime = Math.round((prefs.totalAirtime || 0) + matchAirtime)
  prefs.bestStreak = Math.max(prefs.bestStreak || 0, matchBestStreak)
  prefs.missions = recordMatchMissions(ensureMissionState(prefs.missions), {
    kills: p.kills,
    won: won === 'Victory',
    airtime: matchAirtime,
    damage: matchDamage,
    bestStreak: matchBestStreak,
  })
  if (won === 'Victory') prefs.wins++
  save()
  chime(won === 'Victory' ? 'victory' : 'defeat')
  stats = '+' + xp + ' local XP · ' + p.kills + ' eliminations · ' + p.deaths + ' deaths · ' + Math.round(matchDamage) + ' dmg'
  show('results')
  view.resetScene()
  music(false)
}
function exit(message = '') {
  net.leave()
  reset()
  show('home')
  music(false)
  if (message) note(message)
}
function online(kind: string, code = '') {
  if (lab) return
  net.join(kind, code, roomOptions, {
    changed: () => {
      if (net.status === 'Reconnecting') {
        note('Reconnecting…')
        queue = []
        if (s) return
      }
      if (screen === 'lobby' || (!s && !['creator', 'characters'].includes(screen))) show('lobby')
    },
    state: (snap, events) => {
      id = net.room!.sessionId
      const old = user(),
        p = snap.players.find((p) => p.id === id)
      if (!p) return
      if (!s || (screen === 'results' && snap.left > 0)) {
        reset()
        s = snap
        controls.look(p.yaw, -0.09)
        show('play')
        music(true)
      }
      if (!old?.dead && p.dead) onDeath()
      if (old && old.dead && !p.dead) controls.look(p.yaw, -0.09)
      if (old?.dead && !p.dead) queue = []
      queue = queue.filter((u) => u.seq > p.ack)
      if (!p.dead) for (const u of queue) view.phys.move(p, u)
      playback.receive(snap, old, p)
      s = snap
      for (const f of events) fx(f)
      if (!snap.left && screen !== 'results') end()
    },
    notice: note,
    chat: hear,
    error: exit,
  })
}

function hear(sender: string, key: string) {
  const line = lines.find((l) => l.id === key),
    p = s?.players.find((o) => o.id === sender)
  if (!line || !p) return
  if (notify(line.subtitle, 'voice', p.name)) sound(key, undefined, 'voice', 1)
}
community((code) => online('join', code), note)
addEventListener('gfxsuggest', () => {
  if (document.getElementById('gfxSuggest') || !document.body.classList.contains('play')) return
  const box = document.createElement('div')
  box.id = 'gfxSuggest'
  box.className = 'lobby-tour gfx-suggest'
  box.innerHTML = `<small>PERFORMANCE TIP</small><p>Experiencing slow gameplay? Switch to Recommended graphics for smoother performance.</p><div class="row">${btn('switchRecommended', 'Switch to Recommended', true)}${btn('keepGraphics', 'Keep Current Settings')}</div>`
  document.body.append(box)
})
let editing = -1,
  oldSkin = 0
function outfit() {
  save()
  if (net.lobby?.private) net.send('outfit', { skin: prefs.skin, style: prefs.style })
}
let draftName = ''
function action(a: string) {
  if (a === 'gfxNoticeOk') {
    prefs.gfxNoticeShown = true
    save()
    return show('home')
  }
  if (a === 'gfxNoticeOpen') {
    prefs.gfxNoticeShown = true
    save()
    settingsTab = 'graphics'
    return show('settings')
  }
  if (a === 'switchRecommended') {
    prefs.quality = 'Recommended'
    prefs.batterySaver = false
    view.graphics()
    save()
    document.getElementById('gfxSuggest')?.remove()
    return note('Switched to Recommended graphics')
  }
  if (a === 'keepGraphics') {
    document.getElementById('gfxSuggest')?.remove()
    return
  }
  if (a === 'reportBug') {
    const fb = import.meta.env.VITE_FEEDBACK_URL
    if (fb) window.open(fb, '_blank', 'noopener')
    else note('Public Beta feedback: share a screenshot & steps with Kappa Interactive')
    return
  }
  if (a.startsWith('stab-')) {
    settingsTab = a.slice(5)
    return show('settings')
  }
  if (a.startsWith('heroTab-')) {
    heroTab = a.slice(8) === 'custom' ? 'custom' : 'default'
    return show('characters')
  }
  if (a.startsWith('preset-')) {
    prefs.touchMode = Number(a.slice(7))
    save()
    return show('layout')
  }
  if (a === 'toggleLeftHand') {
    prefs.leftHand = !prefs.leftHand
    save()
    return show('layout')
  }
  if (a.startsWith('claim-')) {
    const mid = a.slice(6)
    const ms = ensureMissionState(prefs.missions)
    const def = dailyMissions().find((m) => m.id === mid)
    if (def && !ms.claimed.includes(mid) && (ms.progress[mid] || 0) >= def.goal) {
      ms.claimed.push(mid)
      prefs.missions = ms
      prefs.xp += def.xp
      save()
      chime('reward')
      note('Mission claimed · +' + def.xp + ' XP')
    }
    return show('missions')
  }
  if (a === 'startTour') {
    tourStep = 0
    return show('home')
  }
  if (a === 'tourNext') {
    tourStep++
    if (tourStep >= tourStops.length) {
      tourStep = -1
      prefs.lobbyTourDone = true
      save()
    }
    return show('home')
  }
  if (a === 'tourBack') {
    tourStep = Math.max(0, tourStep - 1)
    return show('home')
  }
  if (a === 'tourSkip') {
    tourStep = -1
    prefs.lobbyTourDone = true
    save()
    return show('home')
  }
  if (a === 'acceptFullscreen') {
    if ((document.getElementById('fsRemember') as HTMLInputElement | null)?.checked) dismissGuide(true)
    void enterFullscreen(true)
    return show('home')
  }
  if (a === 'dismissGuide') {
    if ((document.getElementById('fsRemember') as HTMLInputElement | null)?.checked) dismissGuide(true)
    return show('home')
  }
  if (a === 'installPwa') {
    void triggerInstallPrompt().then((ok) => {
      if (ok) note('Naadan Militia 3D installed!')
    })
    return
  }
  if (a === 'shareWhatsApp' && net.lobby) {
    const link = `${location.origin}/?join=${net.lobby.code}`
    const msg = `Join my Naadan Militia 3D squad! Room code: ${net.lobby.code} · ${link}`
    if (navigator.share) {
      navigator.share({ title: 'Naadan Militia 3D', text: msg, url: link }).catch(() => {})
    } else {
      window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener')
    }
    return
  }
  if (a === 'profile' && document.body.dataset.account) a = 'account'
  if (['account', 'friends', 'recent', 'top', 'squad'].includes(a)) return openSocial(a)
  if (a === 'search') {
    if (
      confirm(
        'Open this room code to public Quick Match players for one round? Squad text pauses during search.',
      )
    )
      net.send('search')
    return
  }
  if (a === 'cancelSearch') return net.send('cancelSearch')
  if (a === 'privacy') return net.send(a)
  if (a.startsWith('leader-') || a.startsWith('kick-'))
    return net.send(a.split('-')[0], a.slice(a.indexOf('-') + 1))
  if (screen === 'characters' && (a === 'home' || a === 'back') && net.lobby) return show('lobby')
  if (a === 'back' && screen === 'creator') {
    prefs.skin = oldSkin
    return show('characters')
  }
  if (/^(wear|edit|delete)-/.test(a)) {
    const n = Number(a.split('-')[1]),
      h = prefs.heroes[n]
    if (a.startsWith('delete')) {
      if (confirm('Delete ' + h.name + '?')) {
        prefs.heroes.splice(n, 1)
        save()
      }
    } else if (a.startsWith('wear')) {
      prefs.skin = h.skin
      prefs.style = h.style
      outfit()
    } else {
      editing = n
      oldSkin = prefs.skin
      prefs.skin = h.skin
      draftName = h.name
      Object.assign(view.fitting, { style: [...h.style], zoom: 1, anim: 'Idle' })
      return show('creator')
    }
    return show('characters')
  }
  if (a === 'creator') {
    editing = -1
    oldSkin = prefs.skin
    draftName = prefs.name
    Object.assign(view.fitting, { style: [...prefs.style], zoom: 1, anim: 'Idle' })
  }
  if (a === 'saveHero' || a === 'storeHero') {
    const h = { style: styleOf(view.fitting.style), name: nickname(draftName), skin: prefs.skin }
    if (editing < 0 && prefs.heroes.length >= 24) return note('24 slots full · edit or delete a hero first')
    prefs.heroes[editing < 0 ? prefs.heroes.length : editing] = h
    if (a === 'storeHero') {
      prefs.skin = oldSkin
      save()
      return show('characters')
    }
    if (!document.body.dataset.account) prefs.name = h.name
    prefs.style = h.style
    outfit()
    return show(net.lobby ? 'lobby' : 'home')
  }
  if (a === 'randomHero' || a === 'resetHero') {
    view.fitting.style = wardrobe.map((r) =>
      a === 'randomHero' ? Math.floor(Math.random() * (r.length - 1)) : 0,
    )
    return show('creator')
  }
  if (a === 'tutorial') return train(0)
  if (a === 'practice') return train(5)
  if (a === 'nextStage') return advance()
  if (a === 'repeatStage') return train(lesson.stage)
  if (a === 'quitLesson' || a === 'skipWelcome') {
    onboard()
    return exit()
  }
  if (a === 'layout') layouts.startEdit()
  if (a === 'restore') {
    prefs.layout = {}
    return show('layout')
  }
  if (a === 'saveLayout' || a === 'cancelLayout') {
    layouts.finishEdit(a === 'cancelLayout')
    return show('settings')
  }
  if (a.startsWith('bind-')) return layouts.remap(a.slice(5))
  if (a === 'defaults') {
    prefs.bindings = {}
    save()
    return show('mapping')
  }
  if (a === 'fullscreen') {
    void toggleFullscreen().then((active) => {
      if (!active && !isFullscreen() && !isGuideDismissed()) show('fsGuide')
    })
    return
  }
  if (a === 'releaseChat') return releaseChat()
  if (a === 'chat') {
    if (!live()) return
    sound('ui', undefined, 'ui', 0.32)
    page = 0
  }
  if (a === 'moreChat') {
    page = (page + 1) % 3
    return show('chat')
  }
  if (a.startsWith('gear')) {
    weapon = +a.slice(-1)
    return show('arsenal')
  }
  if (a.startsWith('pick')) {
    mode = +a.slice(-1)
    return show('home')
  }
  if (a === 'playMode') return action(['quick', 'rooms', 'offline'][mode])
  if (a === 'rooms') roomOptions = { max: 8, recover: true, fill: false, teams: mode === 1 }
  if (a === 'home' && screen === 'home') return
  if (a === 'blur') {
    if (screen === 'chat') show('play')
    if (!lab && game && live()) show('pause')
    return
  }
  if (a === 'back') {
    if (screen === 'welcome') return action('skipWelcome')
    if (screen === 'mapping') {
      layouts.cancelBind()
      return show('settings')
    }
    if (screen === 'layout') return action('cancelLayout')
    if (screen === 'settings' || screen === 'help') return show(back)
    if (screen === 'lobby' || screen === 'results') return exit()
    return show(s ? 'play' : 'home')
  }
  if (a === 'pause') {
    if (screen === 'play') return show('pause')
    if (screen !== 'home') return action('back')
    return
  }
  if (a === 'launch') return offline()
  if (a === 'exit') {
    if (lesson.stage >= 0) onboard()
    return exit()
  }
  if (a === 'resume' || (a === 'hideScores' && screen === 'scores')) return show('play')
  if (a === 'hideScores') return
  if (a === 'settings' || a === 'help') back = screen
  if (a === 'save') {
    prefs.name = nickname(($('nickname') as HTMLInputElement).value)
    save()
    return show('home')
  }
  if (['quick', 'create', 'join'].includes(a)) {
    const code = a === 'join' ? ($('code') as HTMLInputElement).value.trim().toUpperCase() : ''
    if (a === 'join' && code.length !== 6) return note('Enter the six-character room code')
    return online(a, code)
  }
  if (a === 'lobby') {
    reset()
    return show('lobby')
  }
  if (a === 'copy') {
    navigator.clipboard
      ?.writeText(net.lobby!.code)
      .then(() => note('Room code copied'))
      .catch(() => note(net.lobby!.code))
    return
  }
  if (['mode', 'limit', 'fill', 'recover'].includes(a)) {
    const l = net.lobby!
    roomOptions = {
      max: a === 'limit' ? (l.max <= Math.max(2, l.members.length) ? 8 : l.max - 1) : l.max,
      teams: a === 'mode' ? !l.teams : l.teams,
      recover: a === 'recover' ? !l.recover : l.recover,
      fill: a === 'fill' ? !l.fill : l.fill,
    }
    return net.send('options', roomOptions)
  }
  if (a === 'ready' || a === 'start') return net.send(a)
  if (a === 'scores' && screen === 'scores') return show('play')

  if (a.startsWith('say-')) {
    show('play')
    if (performance.now() < chatAt) return note('Chat cooling down')
    chatAt = performance.now() + rules.chat * 1000
    const key = a.slice(4)
    lesson.signal()
    if (game) hear(id, key)
    else net.send('chat', key)
    return
  }
  if (a.startsWith('skin') || a === 'prev' || a === 'next') {
    prefs.style = []
    prefs.skin = a.startsWith('skin') ? Number(a[4]) : (prefs.skin + (a === 'next' ? 1 : 3)) % 4
    outfit()
    return show(screen)
  }
  show(a)
}
document.addEventListener('pointerdown', unlock)
document.addEventListener('keydown', unlock)
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act
  if (a) {
    if (a !== 'chat') sound('ui', undefined, 'ui', 0.38)
    action(a)
  }
})
$('view').addEventListener('pointerdown', (e) => {
  if (['creator', 'characters', 'arsenal', 'home'].includes(screen)) {
    $('view').setPointerCapture(e.pointerId)
    drag = e.pointerId
    lastX = e.clientX
  }
})
addEventListener('pointermove', (e) => {
  if (drag === e.pointerId) {
    view.rotate(e.clientX - lastX)
    lastX = e.clientX
  }
})
$('view').addEventListener('lostpointercapture', () => (drag = -1))
const releaseChat = setupWheel(action)
layouts.setupLayout()
controls.setupInput(live, action)
function flash(element: string, ms: number) {
  const el = $(element)
  el.style.opacity = '1'
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms })
  el.style.opacity = '0'
}
function fx(e: FX) {
  view.effect(e)
  view.feedback(e, id)
  if (e.kind === 'fire' && e.id === id)
    $('reticle').animate([{ scale: '1.42' }, { scale: '1' }], { duration: 165 })
  if (e.kind === 'kill' && e.id === id) {
    flash('confirmed', 240)
    matchStreak++
    if (matchStreak > matchBestStreak) matchBestStreak = matchStreak
  }
  if (e.kind === 'hit') {
    if (e.id === id) {
      matchDamage += e.amount || 0
      flash('hit', 180)
      sound('hit', undefined, 'combat', 0.42, '', e.parts?.includes('head') ? 1.32 : 1)
    }
    if (e.victim === id) {
      const from = s!.players.find((p) => p.id === e.id)
      if (from) {
        const dir = sub(from.p, user()!.p)
        $('arc').style.rotate = Math.atan2(dir[0], -dir[2]) - controls.yaw + 'rad'
        flash('arc', 620)
      }
      flash('damage', 270)
    }
  }
  if (e.kind === 'kill') {
    const name = (k?: string) => s?.players.find((p) => p.id === k)?.name || 'Player'
    notify(e.id === id ? 'Eliminated ' + name(e.victim) : name(e.id) + '  ›  ' + name(e.victim), 'kill')
  }
  if (e.kind === 'pickup' && e.id === id) {
    const w = e.w!
    if (w < 8) notify(guns[w].name + ' equipped', 'gear')
    else
      notify(
        ['Health restored', 'Ammo refilled', 'Tank refilled', 'Jet boost'][w - 8],
        w === 8 ? 'health' : w === 9 ? 'ammo' : 'fuel',
      )
  }
}
function hud(p: Player) {
  const latency = game ? '' : net.ping ? net.ping + ' ms' : ''
  if ($('ping').textContent !== latency) $('ping').textContent = latency
  const w = p.slots[p.slot]
  const [blue, red] = p.team
    ? s!.teams
    : [p.kills, Math.max(0, ...s!.players.filter((o) => o.id !== p.id).map((o) => o.kills))]
  const place = ranked(s!).findIndex((x) => x.id === p.id) + 1
  const score = !p.team
    ? '<b>You ' +
      blue +
      '</b>' +
      fmt(s!.left) +
      '<em>Lead ' +
      Math.max(blue, red) +
      '</em><small>#' +
      place +
      ' / ' +
      s!.players.length +
      '</small>'
    : '<b>' + blue + '</b>' + fmt(s!.left) + '<em>' + red + '</em>'
  if ($('time').dataset.score !== score) {
    $('time').title = p.team ? 'Blue / Red' : 'Your eliminations / Leader'
    $('time').innerHTML = score
    $('time').dataset.score = score
  }
  $('reticle').style.setProperty('--gap', (p.aim ? 3 : w.id === 2 ? 9 : w.id === 1 ? 6 : 5) + 'px')
  $('loadingAmmo').hidden = !p.reload
  if (p.reload)
    $('loadingAmmo').style.setProperty('--loaded', (1 - p.reload / guns[w.id].reload) * 360 + 'deg')
  meters(p, view.thumbs)
  ranks.updateRanks(s!, p, lesson.stage >= 0, {
    damageDealt: matchDamage,
    airtime: matchAirtime,
    bestStreak: matchBestStreak,
  })
  const status = p.cooldown
    ? 'Recharging · ' + Math.ceil(p.cooldown) + 's'
    : p.depleted
      ? p.ground
        ? 'Release thrust'
        : 'Land to recharge'
      : p.flying
        ? 'Jetpack ' + Math.ceil((100 * p.fuel) / rules.fuel) + '%'
        : p.fuel >= rules.fuel - 0.01
          ? 'Jetpack ready'
          : p.ground
            ? 'Recharging'
            : 'Land to recharge'
  if ($('flight').textContent !== status) $('flight').textContent = status
  $('joystick').classList.toggle('flying', p.flying)
  $('joystick').style.setProperty('--tank', (100 * p.fuel) / rules.fuel + '%')
  if (screen === 'layout') return
  const near = pickups.find(
    (o, i) =>
      !s!.drops[i] &&
      dist(p.p, o.p) <= 1.68 &&
      (o.w < 5 || o.w === 7 || (layouts.simple() && !prefs.autoSupply && o.w >= 8 && o.w <= 10)) &&
      !p.slots.some((c) => c.id === o.w),
  )
  $('use').hidden = !near || !!p.dead
  $('prompt').textContent = p.dead
    ? 'Respawning in ' + Math.ceil(p.dead)
    : near
      ? (mobile ? 'Take' : layouts.keyName('KeyE')) +
        ' · ' +
        (guns[near.w]?.name ?? ['Health', 'Ammo', 'Fuel'][near.w - 8])
      : !w.n && !p.reload
        ? 'Reload or switch weapon'
        : ''
}
function onDeath() {
  matchStreak = 0
  controls.clear()
  if (screen === 'scores' || screen === 'chat') show('play')
}
function tick() {
  const p = user()
  if (!p || !s || !s.left) return
  if (game && ['pause', 'settings', 'help', 'layout', 'mapping'].includes(screen)) {
    playback.before(s)
    return
  }
  playback.before(s)
  const input = live()
    ? controls.controls(++seq, p.slot)
    : { ...empty(), yaw: controls.yaw, pitch: controls.pitch, seq: ++seq }
  if (live() && p.flying) matchAirtime += rules.dt
  if (live()) {
    controls.assist.gain = lesson.stage >= 0 ? 1.15 : support.strength * prefs.assistStrength
    if (prefs.assist) controls.assist.update(p, s.players, view.phys, input)
    else controls.assist.reset()
    controls.look(input.yaw, input.pitch)
  }
  if (live() && layouts.simple()) {
    const clip = p.slots[p.slot]
    // Send a distinct pickup request so manual supplies stay manual even beside a weapon.
    if (
      prefs.autoTake &&
      lesson.stage !== 3 &&
      pickups.some(
        (item, i) =>
          !s!.drops[i] &&
          (item.w < 5 || item.w === 7) &&
          !p.slots.some((c) => c.id === item.w) &&
          dist(p.p, item.p) <= 1.68,
      )
    ) {
      input.takeWeapon = true
    }
    if (!clip.n && clip.reserve && !p.reload && prefs.autoLoad) input.reload = true
    if (!clip.n && !prefs.autoLoad) input.fire = false
  }
  if (game) {
    if (lab) {
      if (labConfig.Health) p.hp = 10000
      else if (p.hp > 100) p.hp = 100
      if (labConfig.Ammunition) for (const item of p.slots) item.n = guns[item.id].cap
      if (labConfig.Fuel) Object.assign(p, { fuel: rules.fuel, cooldown: 0, flightTime: 0, depleted: false })
      if (view.labLens.free) {
        const pos = view.labLens.pos
        const d = forward(input.yaw, input.pitch)
        pos.x += d[0] * input.z * 0.3
        pos.y += d[1] * input.z * 0.3
        pos.z += d[2] * input.z * 0.3
        pos.x += Math.cos(input.yaw) * input.x * 0.3
        pos.z += Math.sin(input.yaw) * input.x * 0.3
        pos.y += (Number(input.fly) - Number(input.crouch)) * 0.3
        Object.assign(input, empty(), { yaw: p.yaw, pitch: p.pitch })
      }
    }
    const dead = p.dead
    game.step(new Map([[id, input]]))
    const events = game.drain()
    events.forEach(fx)
    if (lesson.update(game, p, events)) return advance()
    if (!dead && p.dead) onDeath()
    if (dead && !p.dead) controls.look(p.yaw, -0.09)
    if (!s.left) end()
  } else if (net.status === 'Connected') {
    net.send('input', input)
    queue.push(input)
    if (queue.length > 20) queue.shift()
    if (!p.dead) view.phys.move(p, input)
  }
}
let lastHud = 0,
  lastRender = 0,
  lastDraw = 0
function frame(ms: number) {
  const t = ms / 1000,
    dt = Math.min(0.15, t - prev)
  prev = t
  acc += dt
  while (acc >= rules.dt) {
    acc -= rules.dt
    tick()
  }
  if (document.hidden) {
    requestAnimationFrame(frame)
    return
  }
  const interval =
    1000 /
    (s && screen !== 'results'
      ? view.frameLimit()
      : screen === 'creator'
        ? 30
        : prefs.quality === 'Low'
          ? 12
          : mobile
            ? 15
            : 20)
  if (ms - lastRender < interval - 0.65) {
    requestAnimationFrame(frame)
    return
  }
  const elapsed = Math.min(0.15, (ms - lastDraw) / 1000)
  lastDraw = ms
  lastRender = ms - ((ms - lastRender + 0.65) % interval) + 0.65
  const p = user()
  if (p && screen !== 'results') {
    const display = playback.sample(s!, id, elapsed, acc / rules.dt)
    view.draw(
      game && ['pause', 'settings', 'help', 'layout', 'mapping'].includes(screen) ? 0 : elapsed,
      t,
      display,
      display.players.find((q) => q.id === id),
    )
    if (ms - lastHud > 32) {
      hud(p)
      lastHud = ms
    }
  } else view.draw(elapsed, t)
  requestAnimationFrame(frame)
}
apply()
view
  .init()
  .then(() => {
    const entry = document.body.dataset.entry
    const joinCode = new URLSearchParams(location.search).get('join')?.trim().toUpperCase()
    if (joinCode && /^[A-Z0-9]{6}$/.test(joinCode)) online('join', joinCode)
    else if (entry === 'tutorial') action('tutorial')
    else show(entry === 'offline' ? 'offline' : lab || prefs.onboarded ? 'home' : 'welcome')
    if (lab) {
      setInterval(() => {
        const a = audioInfo()
        parent.postMessage(
          { audio: a.surface + ' · ' + a.active + ' sources · ' + view.fps + ' fps' },
          location.origin,
        )
      }, 500)
      window.onmessage = (e) => {
        if (e.origin !== location.origin || e.source !== parent || !e.data?.balance) return
        try {
          if (!['/developer', '/developer/'].includes(parent.location.pathname)) return
        } catch {
          return
        }
        const q = (labConfig = e.data)
        tune(q.balance)
        prefs.steps = q.steps
        levels()
        if (q.mode === 'sandbox') {
          prefs.bots = Math.max(0, Math.min(7, Math.floor(q.bots)))
          prefs.difficulty = ai.difficulty
          offline()
          window.focus()
        }
        if (q.mode === 'hero') {
          exit()
          action('creator')
        }
        if (q.mode === 'left' || q.mode === 'right') {
          unlock()
          const at = add(
            user()?.p || [0, 0, 0],
            forward(controls.yaw + Math.PI / 2),
            q.mode === 'left' ? -4 : 4,
          )
          if (q.sound.startsWith('fire')) sound(q.sound, at)
          else contact(q.sound, at, false, 1)
        }
        if (q.Camera && !view.labLens.free) view.labLens.pos.fromArray(upLab())
        Object.assign(view.labLens, { free: q.Camera, hit: q.Hitboxes, collision: q.Colliders })
        $('hud').style.visibility = $('labels').style.visibility = q.HideHUD ? 'hidden' : ''
      }
    }
    $('loading').style.opacity = '0'
    setTimeout(() => ($('loading').hidden = true), 270)
    requestAnimationFrame(frame)
    if (import.meta.env.PROD && 'serviceWorker' in navigator)
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          function update() {
            if (!reg.waiting || !navigator.serviceWorker.controller) return
            $('update').hidden = false
            $('update').onclick = () => {
              navigator.serviceWorker.oncontrollerchange = () => location.reload()
              reg.waiting?.postMessage('update')
            }
          }
          update()
          reg.onupdatefound = () =>
            reg.installing?.addEventListener('statechange', () => setTimeout(update, 300))
        })
        .catch(console.warn)
  })
  .catch((e) => {
    window.dispatchEvent(new Event('loaderror'))
    console.error(e)
  })
if (location.hash === '#qa')
  Object.assign(window, {
    check: () => ({
      screen,
      stage: lesson.stage,
      p: user(),
      s,
      fps: view.fps,
      graphics: view.graphicsTelemetry(),
      workload: view.workload(),
      pose: view.pose(id),
      room: net.lobby,
      audio: audioInfo(),
      yaw: controls.yaw,
    }),
    finish: () => {
      if (game) game.s.left = 2 * rules.dt
    },
  })
