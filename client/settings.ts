import type { MissionProgress } from './missions'

export const volume = {
  master: 0.8,
  menu: 0.48,
  match: 0.14,
  combat: 1,
  ambient: 0.22,
  voice: 0.85,
  ui: 0.5,
  steps: 0.86,
}

export const defaults = {
  onboarded: false,
  lobbyTourDone: false,
  best: 0,
  bestStreak: 0,
  desktop: 0, // 0=Mouse+KB, 1=Trackpad+KB, 2=Keyboard only
  touchMode: 0, // 0=Two thumbs (Simple), 1=Three fingers, 2=Four fingers
  dualJet: false,
  leftFire: false,
  touchY: 1,
  shake: 0.2,
  reducedMotion: false,
  autoLoad: true,
  autoSupply: true,
  autoTake: false,
  snapGrid: true,

  deadzone: 0.12,
  stickGain: 1,
  focusGain: 1,
  floating: false,
  leftHand: false,
  bindings: {} as Record<string, string>,
  layout: {} as Record<string, { x?: number; y?: number; scale: number; alpha: number; off: boolean }>,
  name: 'Player',
  skin: 0,
  style: [] as number[],
  xp: 0,
  played: 0,
  wins: 0,
  kills: 0,
  deaths: 0,
  totalDamage: 0,
  totalAirtime: 0,
  bots: 5,
  difficulty: 0,
  recovery: true,
  team: false,
  // Adaptive graphics engine settings (V1.6.1)
  quality: 'Recommended', // Recommended (legacy Auto) | Battery Saver | Low | Balanced | High | Ultra
  gfxFirstLaunchDone: false,
  gfxNoticeShown: false,
  batterySaver: false,
  frameMode: 3, // 0=60, 1=30, 2=45, 3=Preset/Auto, 4=90/Max
  resolution: 1,
  textureLevel: 2, // 0=Low, 1=Medium, 2=High
  shadowLevel: 2, // 0=Off, 1=Low, 2=Medium, 3=High
  effectsLevel: 2, // 0=Low, 1=Medium, 2=High
  aa: true,
  shadows: true,
  textures: true,
  particles: true,
  environment: true,
  envMood: 0, // 0=Sunny Kerala, 1=Golden Evening, 2=Monsoon Mist
  scopeGain: 1,
  assist: true,
  assistStrength: 1, // Scaled gently within fair server-validated bounds
  gyro: false,
  audioOutput: 0, // 0=Headphones, 1=Mobile Speaker, 2=Bluetooth
  audioRange: 1, // 0=Studio, 1=Balanced, 2=Night
  muteHidden: true,
  heroes: [] as { name: string; skin: number; style: number[] }[],
  avatar: -1,
  missions: undefined as MissionProgress | undefined,

  mouse: 1,
  vertical: 1,
  reticleSize: 1,
  reticleOpacity: 1,
  inset: 0,
  touch: 1,
  keys: 1,
  size: 1,
  opacity: 0.85,
  ...volume,
}

export const prefs = { ...defaults }

try {
  const saved = JSON.parse(localStorage.getItem('junction.v1') || '{}')
  Object.assign(prefs, saved)
  prefs.vertical = saved.vertical ?? prefs.mouse
  // Migrate older boolean toggles into V1.6 level selectors if not yet saved.
  if (saved.textureLevel == null && typeof saved.textures === 'boolean')
    prefs.textureLevel = saved.textures ? 2 : 0
  if (saved.shadowLevel == null && typeof saved.shadows === 'boolean')
    prefs.shadowLevel = saved.shadows ? 2 : 0
  if (saved.effectsLevel == null && typeof saved.particles === 'boolean')
    prefs.effectsLevel = saved.particles ? 2 : 0
} catch {}

if (prefs.quality === 'Medium') prefs.quality = 'Balanced'
if (prefs.quality === 'Auto') prefs.quality = 'Recommended'
if (!['Recommended', 'Battery Saver', 'Low', 'Balanced', 'High', 'Ultra'].includes(prefs.quality))
  prefs.quality = 'Recommended'
if (!Array.isArray(prefs.style)) prefs.style = []

let migrated = false
try {
  migrated = !!localStorage.getItem('heroesMigrated')
} catch {}
if (!Array.isArray(prefs.heroes)) prefs.heroes = []
if (prefs.style.length && !prefs.heroes.length && !migrated) {
  prefs.heroes.push({ name: prefs.name, skin: prefs.skin, style: prefs.style })
  save()
  try {
    localStorage.setItem('heroesMigrated', '1')
  } catch {}
}

export function save() {
  if (location.hash === '#developer-test') return
  try {
    if (document.body.dataset.account) {
      dispatchEvent(new Event('saveprofile'))
      // Save only device preferences on this browser. Preserve the guest's own inventory and stats.
      const guest = JSON.parse(localStorage.getItem('junction.v1') || '{}')
      const personal = new Set(['name','avatar','skin','style','heroes','xp','played','kills','deaths','wins','best','bestStreak','missions'])
      for (const [k,v] of Object.entries(prefs)) if (!personal.has(k)) guest[k] = v
      localStorage.setItem('junction.v1', JSON.stringify(guest))
    }
    else localStorage.setItem('junction.v1', JSON.stringify(prefs))
  } catch {}
}

export const mobile = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1
export const $ = (id: string) => document.getElementById(id)!
export const fmt = (s: number) =>
  Math.floor(Math.ceil(s) / 60) + ':' + String(Math.ceil(s) % 60).padStart(2, '0')
export function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
}
