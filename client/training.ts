import { contact } from './audio'
import { add, forward, rules, clip, dist, pickups, Player, type V } from '../shared/config'
import { Game, FX } from '../shared/sim'
import { mobile, prefs, $ } from './settings'
import { keyName as key, simple, combined } from './layout'
import { checkpoint } from './render'
const titles = ['Move & turn', 'First flight', 'Target practice', 'Gear up', 'Radio check']
const sites = [
  [4, 0, 18],
  [-15, 0, -6],
  [4, 0, 17],
  [4, 0, 20],
  [4, 0, 18],
]
const rings = [
  [4, 0.07, 12],
  [-15, 3.76, -17],
]
let moved = false,
  turned = false,
  flown = false,
  switched = false,
  loaded = false,
  scoped = false,
  called = false,
  demonstrated = false
let collected = new Set<number>(),
  since = 0,
  original: V[] = [],
  prompt = '',
  lastHint = 0
export let stage = -1
export function stop() {
  original.forEach((v, i) => (pickups[i].p = v))
  original = []
  stage = -1
  checkpoint(null)
  $('lesson').replaceChildren()
  document.querySelectorAll('.guide').forEach((el) => el.classList.remove('guide'))
}
export function start(g: Game, p: Player, n: number) {
  stage = n
  since = 0
  prompt = ''
  lastHint = 0
  moved = turned = flown = switched = loaded = scoped = called = demonstrated = false
  collected.clear()
  if (n === 5) {
    g.s.left = 75
    g.fill(2)
    return
  }
  p.p = [...sites[n]]
  p.yaw = 0
  p.protected = 0
  if (n < 2) checkpoint(rings[n])
  if (n === 2 || n === 4) {
    const target = g.add('coach', n === 2 ? 'Practice target' : 'Coach', 2)
    target.p = [4.55, 0, 9]
    target.protected = 0
    target.yaw = Math.PI
  }
  // Keep unrelated drops from changing the training loadout or triggering boosts.
  g.s.drops.fill(1e6)
  if (n === 3) {
    p.slots[1] = clip(4)
    p.slots[1].n = 2
    p.hp = 45
    p.fuel = 28
    p.regen = 30
    p.slots[0].reserve = 0
    original = pickups.map((x) => x.p)
    for (const [i, w] of [8, 9, 10].entries()) {
      const drop = pickups.findIndex((item) => item.w === w)
      pickups[drop].p = [4, 0, 16 - 3 * i]
      g.s.drops[drop] = 0
    }
  }
}
export function signal() {
  if (stage === 4) called = true
}
function tip(text: string, highlight = '') {
  if (text === prompt) return
  prompt = text
  document.querySelectorAll('.guide').forEach((el) => el.classList.remove('guide'))
  if (mobile && highlight) $(highlight).classList.add('guide')
  const pct = Math.round(((stage + 1) / 5) * 100)
  $('lesson').innerHTML =
    stage === 5
      ? text
        ? '<div class="hint">' + text + '</div>'
        : ''
      : `<div class="course"><button data-act="repeatStage" aria-label="Restart step">↻</button><div><small>TRAINING GROUND · ${stage + 1} / 5 (${pct}%)</small><strong>${titles[stage]}</strong><div class="course-bar"><i style="width:${pct}%"></i></div></div><button data-act="nextStage">Skip ›</button></div><aside class="course-list">${titles.map((t, i) => `<div class="${i < stage ? 'done' : i === stage ? 'now' : ''}">${i < stage ? '✓' : i === stage ? '◆' : '○'} ${t}</div>`).join('')}</aside><div class="hint">${text}</div><button class="quitLesson" data-act="quitLesson">End tutorial</button>`
}
export function update(g: Game, p: Player, events: FX[]) {
  if (stage < 0) return false
  if (stage === 5) {
    if (g.s.tick - lastHint > 300) {
      lastHint = g.s.tick
      tip(
        p.dead
          ? 'You return after five seconds'
          : p.hp < 50
            ? 'Break sight and find a green health kit'
            : p.fuel < 25
              ? 'Land to recharge your jetpack'
              : !p.kills
                ? [
                    'Use cover between bursts · Aim for the torso',
                    mobile ? 'Tap the timer for live ranks' : 'Hold ' + key('Tab') + ' for live ranks',
                    'Cross a green health kit to heal',
                    'Fly above cover · Land to recharge',
                  ][Math.floor(lastHint / 300) % 4]
                : '',
      )
    } else if (g.s.tick - lastHint > 110) tip('')
    return false
  }
  g.s.left = 300
  if (since) return g.s.tick - since >= 24
  const aim = mobile ? 'Tap AIM' : 'Hold ' + key('KeyZ')
  let done = false
  if (stage === 0) {
    moved ||= dist(p.p, sites[0]) > 1
    turned ||= Math.abs(p.yaw) > 0.035
    tip(
      !turned
        ? mobile
          ? 'Swipe the view to turn'
          : prefs.desktop === 0
            ? 'Click and move the mouse or trackpad'
            : 'Turn with ' + key('ArrowLeft') + ' / ' + key('ArrowRight')
        : mobile
          ? 'Light drag walks · Full drag runs to the gold ring'
          : key('KeyW') + ' to move · Hold ' + key('ShiftLeft') + ' to sprint to the ring',
      turned ? 'joystick' : '',
    )
    done = moved && turned && dist(p.p, rings[0]) < 1.85
  } else if (stage === 1) {
    flown ||= p.flying
    tip(
      p.cooldown
        ? 'Recharging ' + Math.ceil(p.cooldown) + 's · Keep moving then release and try again'
        : !flown
          ? combined()
            ? 'Push past the top for 0.3s · Fly 4s, recharge 8s'
            : mobile
              ? 'Hold JET to fly'
              : 'Hold ' + key('Space') + ' to fly · 4s tank, 8s cooldown'
          : p.ground
            ? 'Land inside the gold ring · Ground restores fuel'
            : 'Fly forward · Release thrust above the roof ring',
      combined() ? 'joystick' : 'jet',
    )
    done = flown && p.ground && dist(p.p, rings[1]) < 2.35
  } else if (stage === 2) {
    tip(
      simple()
        ? 'Ground combat · Hold Fire and drag to track'
        : mobile
          ? 'Swipe to aim · Hold Fire'
          : prefs.desktop === 2
            ? 'Aim with look keys · Hold ' + key('KeyF')
            : 'Aim at the target · Click or hold ' + key('KeyF'),
      'shoot',
    )
    done = p.kills > 0
  } else if (stage === 3) {
    for (const e of events) if (e.id === p.id && e.kind === 'pickup') collected.add(e.w!)
    // A slow learner still needs an eligible fuel pickup after the reload step.
    if (!collected.has(10)) p.regen = rules.delay
    if (!loaded && !p.slots[1].reserve && p.slots[1].n < 5) p.slots[1].reserve = 5
    switched ||= p.slot === 1
    scoped ||= p.slot === 1 && p.aim
    loaded ||= p.slots[1].n === 5
    const missing = [8, 9, 10].find((w) => !collected.has(w))
    if (p.slot !== 1 && !loaded)
      tip(mobile ? 'Switch to your sniper' : 'Select the sniper with ' + key('Digit2'), 'weapon')
    else if (!loaded) tip('Reload the sniper · ' + (mobile ? 'Tap reload' : key('KeyR')), 'reload')
    else if (!scoped && p.slot !== 1) tip('Return to the sniper in slot 2', 'weapon')
    else if (!scoped) tip(aim + ' with the sniper in slot 2', 'aim')
    else if (missing)
      tip(
        'Collect health, ammo and fuel ahead · ' +
          collected.size +
          '/3' +
          (simple() && !prefs.autoSupply ? ' · Tap Take' : ''),
      )
    done = switched && loaded && scoped && !missing
  } else {
    if (g.s.tick === 3 || g.s.tick === 28)
      contact('road', add(p.p, forward(p.yaw + Math.PI / 2), g.s.tick === 3 ? 3 : -3), false, 1)
    tip(
      called
        ? 'Watch the ranks and your five-second respawn'
        : g.s.tick < 54
          ? 'Listen for footsteps · Right, then left'
          : (mobile ? 'Tap Chat' : key('KeyQ') + ' · Open chat') + ' and send a Malayalam call',
      'chat',
    )
    if (called && !demonstrated && !g.s.players[1].dead) {
      demonstrated = true
      p.protected = 0
      g.hurt(g.s.players[1], p, 100, 0)
    }
    done = demonstrated && !p.dead
  }
  if (done) {
    tip('✓ Step complete')
    since = g.s.tick
  }
  return false
}
