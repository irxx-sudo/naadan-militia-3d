import { wardrobe, styleOf } from '../shared/style'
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
import { prefs, volume, qualityLabels, targetFps, save, $, esc, mobile, fmt } from './settings'
import * as view from './render'
import * as controls from './input'
import * as net from './network'
import { contact, music, unlock, sound, levels, audioInfo } from './audio'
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
const quality = ['Auto', 'Low', 'Medium', 'High']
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
  chars(prefs.skin) +
  '<div>' +
  esc(prefs.name) +
  '<small>LV ' +
  level() +
  ' &nbsp; · &nbsp; ' +
  prefs.xp +
  ' XP</small></div>'
function home() {
  const i = prefs.skin
  return `<section class="home">
 <nav><img class="brand" src="/art/logo.webp" alt="Naadan Militia 3D">
 <div class="tabs">${btn('home', 'Play')}${btn('characters', 'Heroes')}${btn('arsenal', 'Arsenal')}${btn('map', 'Map')}${btn('profile', 'Player stats')}</div>
 <div class="tools">${btn('profile', profile())}${btn('settings', icon('M2 6h5m5 0h10M2 12h12m5 0h3M2 18h5m5 0h10M7 4h5v4H7zM14 10h5v4h-5zM7 16h5v4H7z'), false, 'aria-label="Settings"')}${btn('fullscreen', icon('M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6'), false, 'aria-label="Fullscreen"')}</div></nav>
 <aside class="party glass"><h4>Party lobby <span>1 / 8</span></h4>
 <div class="member">${crown}${chars(i)}<div>${esc(prefs.name)}<small>Ready</small></div></div>
 ${btn('rooms', '＋ &nbsp; Invite friends')}
 ${btn('joinDialog', 'Join with code')}</aside>
 <aside class="career glass"><h4>Player stats <span>LV ${level()}</span></h4>
 <div>${['Matches', 'Wins', 'Eliminations'].map((v, j) => '<div>' + [prefs.played, prefs.wins, prefs.kills][j] + '<small>' + v + '</small></div>').join('')}</div>
 <progress value="${prefs.xp % 500}" max="500"></progress><small>${500 - (prefs.xp % 500)} XP to next level</small></aside>
 <section class="queue glass">${btn('playMode', 'Play · ' + modes[mode], true)}
 <div>${btn('quick', 'Quick match')}${btn('rooms', 'Create room')}${btn('joinDialog', 'Join room')}${btn('offline', 'Offline battle')}</div>
 <small>Naadan Junction &nbsp; • &nbsp; ${mode === 1 ? 'Private room' : mode === 0 ? 'Public matchmaking' : 'Local match'} &nbsp; • &nbsp; V1.4</small></section>
 <aside class="cards">
 <section class="glass"><h4>Current hero</h4><div class="chosen">${chars(i)}<div>${names[i]}<small>${roles[i]}</small><strong>${packs[i]}</strong></div></div>
 ${btn('creator', 'Create your hero', true)}</section>
 <section class="glass"><h4>Weapons</h4><div class="guns">${[0, 1].map((w) => btn('gear' + w, '<img alt="" src="' + view.thumbs[w] + '">' + guns[w].name)).join('')}</div>${btn('arsenal', 'Open arsenal', true)}</section>
 <section class="glass"><h4>Game mode</h4><div class="modes">${modes.map((v, j) => btn('pick' + j, '<img alt="" src="' + view.scenes[j] + '">' + v, mode === j, 'aria-pressed="' + (mode === j) + '"')).join('')}</div></section>
 </aside></section>`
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
            '</small></div><small style="margin-left:auto">' +
            (!p.connected ? 'Reconnecting' : p.id === l.host ? 'Host' : p.ready ? 'Ready' : 'Joined') +
            '</small></div>',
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
          (l.fill ? 'BOT slots to fill · ' + (l.max - l.members.length) : 'Waiting for players to ready up') +
          '</p>'
        : '<h3 style="margin-top:16px">' +
          (l.countdown ? 'Starting in ' + l.countdown : 'Waiting for another player…') +
          '</h3>') +
      '<div class="row">' +
      btn('exit', 'Leave room') +
      '</div>',
  )
}
function show(next: string) {
  if (screen === 'chat' && next !== 'chat') closeWheel()
  view.fitting.active = next === 'creator'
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
        '<p>Learn the controls in five short steps.</p><div class="row">' +
          btn('tutorial', 'Start tutorial', true) +
          btn('skipWelcome', 'Skip') +
          '</div>',
      )
      break
    case 'practiceOffer':
      html = panel(
        'Ready for a practice match?',
        '<p>75 seconds against two beginner bots. Practice won’t change your stats.</p><div class="row">' +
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
          btn('saveHero', 'Save', true) +
          '</div>',
        true,
      )
      break
    }
    case 'characters':
      html = panel(
        'Heroes',
        '<div class="roster stack">' +
          names
            .map((n, i) =>
              btn(
                'skin' + i,
                chars(i) +
                  '<div>' +
                  n +
                  '<br><small>' +
                  roles[i] +
                  '</small></div>' +
                  (prefs.skin === i ? ' ✓' : ''),
                prefs.skin === i,
              ),
            )
            .join('') +
          '</div><div class="row">' +
          btn('creator', 'Create your hero') +
          btn('home', 'Confirm', true) +
          '</div><p>' +
          outfits[prefs.skin] +
          ' · ' +
          packs[prefs.skin] +
          '<br>Drag to inspect the jetpack.</p>',
        true,
      )
      break
    case 'profile':
      html = panel(
        'Local profile',
        field('Nickname', '<input id="nickname" maxlength="18" value="' + esc(prefs.name) + '">') +
          '<p>Level ' +
          level() +
          ' · ' +
          prefs.xp +
          ' XP</p>' +
          ['Matches played', 'Wins', 'Eliminations', 'Deaths', 'Best eliminations in a match']
            .map((a, i) =>
              field(a, String([prefs.played, prefs.wins, prefs.kills, prefs.deaths, prefs.best][i])),
            )
            .join('') +
          '<div class="row">' +
          btn('save', 'Save profile', true) +
          '</div>',
      )
      break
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
            : 'WASD moves, Shift sprints, C crouches, Space flies and J jumps. Aim with the mouse or arrows. F or left click fires. Z or right click aims. V swaps shoulders. Hold G and drag for free look. R reloads, 1 / 2 switch, E takes gear and X uses the knife. Q opens chat, arrows choose, Enter sends. Tab shows scores. Esc pauses.') +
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
          btn(game ? 'launch' : 'lobby', game ? 'Rematch' : 'Return to lobby', true) +
          '</div>',
      )
      break
    case 'chat':
      html = chatWheel(page)
      break
    case 'settings':
      html = panel(
        'Settings',
        (!s ? btn('tutorial', 'Replay tutorial') : '') +
          select(
            'Desktop',
            'desktop',
            ['Mouse + keyboard', 'Trackpad + keyboard', 'Keyboard only'],
            prefs.desktop,
          ) +
          btn('mapping', 'Keyboard controls') +
          select(
            'Mobile',
            'touchMode',
            ['Simple · Two thumbs', 'Advanced · Three fingers', 'Custom · Four fingers'],
            prefs.touchMode,
          ) +
          btn('layout', 'Customize controls') +
          setting('Left-handed layout', 'leftHand') +
          setting('Floating joystick', 'floating') +
          setting('Advanced combined flight', 'dualJet') +
          setting('Stick sensitivity', 'stickGain', 0.4, 2) +
          setting('Dead zone', 'deadzone', 0, 0.4) +
          '<h3>Two-thumb options</h3>' +
          setting('Auto-reload', 'autoLoad') +
          setting('Auto-collect supplies', 'autoSupply') +
          setting('Auto-take weapons', 'autoTake') +
          '<h3>General</h3>' +
          setting('Focused sensitivity', 'focusGain', 0.25, 2) +
          select('Graphics', 'quality', quality.map((q) => qualityLabels[q] || q), quality.indexOf(prefs.quality)) +
          select('Frame limit', 'frameMode', ['60 FPS', '30 FPS', '45 FPS'], prefs.frameMode) +
          setting('Mouse horizontal', 'mouse', 0.2, 3) +
          setting('Mouse vertical', 'vertical', 0.2, 3) +
          setting('Crosshair size', 'reticleSize', 0.55, 1.8) +
          setting('Crosshair opacity', 'reticleOpacity', 0.25, 1) +
          setting('Control inset', 'inset', 0, 1) +
          setting('Keyboard look', 'keys', 0.2, 3) +
          setting('Touch horizontal', 'touch', 0.2, 3) +
          setting('Touch vertical', 'touchY', 0.2, 3) +
          setting('Camera shake', 'shake') +
          setting('Control size', 'size', 0.8, 1.24) +
          setting('Control opacity', 'opacity', 0.3, 1) +
          '<h3 style="margin-top:18px">Sound</h3>' +
          Object.keys(volume)
            .map((k, i) =>
              setting(
                [
                  'Master',
                  'Menu music',
                  'Gameplay music',
                  'Combat',
                  'Environment',
                  'Malayalam voices',
                  'Interface',
                  'Footsteps',
                ][i],
                k as keyof typeof volume,
              ),
            )
            .join('') +
          '<div class="row">' +
          btn('back', 'Done', true) +
          '</div>',
      )
      break
  }
  ui.innerHTML = html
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
  if (k === 'quality') view.graphics()
  apply()
}
function offline() {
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
  if (won === 'Victory') prefs.wins++
  save()
  stats = '+' + xp + ' local XP · ' + p.kills + ' eliminations · ' + p.deaths + ' deaths'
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
      if (screen === 'lobby' || !s) show('lobby')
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
let draftName = ''
function action(a: string) {
  if (a === 'creator') {
    draftName = prefs.name
    Object.assign(view.fitting, { style: [...prefs.style], zoom: 1, anim: 'Idle' })
  }
  if (a === 'saveHero') {
    prefs.style = styleOf(view.fitting.style)
    prefs.name = nickname(draftName)
    save()
    return show('home')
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
    if (document.fullscreenElement) document.exitFullscreen()
    else if (document.documentElement.requestFullscreen)
      document.documentElement.requestFullscreen().catch(() => note('Fullscreen unavailable'))
    else note('Use your browser fullscreen control')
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
    save()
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
let reticleBloom = 0
let lastBloomAt = 0
function fx(e: FX) {
  view.effect(e)
  view.feedback(e, id)
  if (e.kind === 'fire' && e.id === id) {
    const wid = e.w ?? 0
    reticleBloom = Math.min(18, reticleBloom + (wid === 2 ? 9 : wid === 4 ? 10 : wid === 3 ? 7 : 3.2))
    lastBloomAt = performance.now()
    $('reticle').animate(
      [
        { transform: 'translate(-50%, -50%) scale(calc(var(--rs, 1) * 1.07))' },
        { transform: 'translate(-50%, -50%) scale(var(--rs, 1))' },
      ],
      { duration: 120, easing: 'ease-out' },
    )
  }
  if (e.kind === 'kill' && e.id === id) flash('confirmed', 280)
  if (e.kind === 'hit') {
    if (e.id === id) {
      const head = !!e.parts?.includes('head')
      $('hit').classList.toggle('headshot', head)
      flash('hit', head ? 240 : 175)
      sound('hit', undefined, 'combat', 0.42, '', head ? 1.32 : 1)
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
  const score = '<b>' + blue + '</b>' + fmt(s!.left) + '<em>' + red + '</em>'
  if ($('time').dataset.score !== score) {
    $('time').title = p.team ? 'Blue / Red' : 'Your eliminations / Best opponent'
    $('time').innerHTML = score
    $('time').dataset.score = score
  }
  // Dynamic SVG reticle gap: tight on ADS/crouch, expands when moving/sprinting/flying/firing
  const nowMs = performance.now()
  if (lastBloomAt) {
    const dec = (nowMs - lastBloomAt) / 1000
    reticleBloom = Math.max(0, reticleBloom - dec * 26)
  }
  lastBloomAt = nowMs
  const speed = Math.hypot(p.v[0], p.v[2])
  const baseGap = p.aim ? (w.id === 2 ? 2 : -2) : w.id === 2 ? 8 : w.id === 1 ? 3 : w.id === 4 ? 1 : 2
  const moveSpread = p.aim ? Math.min(2.5, speed * 0.25) : Math.min(8, speed * 0.75) + (p.flying ? 4.5 : !p.ground ? 3.5 : 0) - (p.crouch ? 1.8 : 0)
  const gap = Math.max(-3.5, Math.min(22, baseGap + moveSpread + reticleBloom))
  $('reticle').style.setProperty('--gap', gap.toFixed(1) + 'px')
  $('loadingAmmo').hidden = !p.reload
  if (p.reload)
    $('loadingAmmo').style.setProperty('--loaded', (1 - p.reload / guns[w.id].reload) * 360 + 'deg')
  meters(p, view.thumbs)
  ranks.updateRanks(s!, p, lesson.stage >= 0)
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
  $('joystick').classList.toggle('cooldown', p.cooldown > 0 || p.depleted)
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
  if (live()) {
    controls.assist.gain = lesson.stage >= 0 ? 1.15 : support.strength
    controls.assist.update(p, s.players, view.phys, input)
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
  // Pause WebGL rendering completely while backgrounded to prevent device heating
  if (document.hidden) {
    prev = ms / 1000
    requestAnimationFrame(frame)
    return
  }
  const t = ms / 1000,
    dt = Math.min(0.15, t - prev)
  prev = t
  acc += dt
  while (acc >= rules.dt) {
    acc -= rules.dt
    tick()
  }
  // Menus and overlays throttle down cleanly to save battery and prevent heating.
  const idle = ['welcome', 'home', 'pause', 'settings', 'help', 'layout', 'mapping', 'results'].includes(screen)
  const fpsLimit = idle ? (drag >= 0 ? 30 : 20) : targetFps()
  const interval = 1000 / fpsLimit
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
    show(lab || prefs.onboarded ? 'home' : 'welcome')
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
    $('status').textContent = 'Load failed. Reload to retry.'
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
      render: view.renderStats(),
      pose: view.pose(id),
      room: net.lobby,
      audio: audioInfo(),
      yaw: controls.yaw,
    }),
    finish: () => {
      if (game) game.s.left = 2 * rules.dt
    },
  })
