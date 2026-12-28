export const volume = {
  master: 0.8,
  menu: 0.48,
  match: 0.15,
  combat: 1,
  ambient: 0.2,
  voice: 0.85,
  ui: 0.5,
  steps: 0.86,
}
export const defaults = {
  onboarded: false,
  best: 0,
  desktop: 0,
  touchMode: 0,
  dualJet: false,
  touchY: 1,
  shake: 0.2,
  autoLoad: true,
  autoSupply: true,
  autoTake: false,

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
  bots: 5,
  difficulty: 0,
  recovery: true,
  team: false,
  quality: 'Auto',
  frameMode: 0,
  fpsSet: false,

  mouse: 1,
  vertical: 1,
  reticleSize: 1,
  reticleOpacity: 1,
  inset: 0,
  touch: 1,
  keys: 1,
  size: 1,
  opacity: 0.8,
  ...volume,
}
// A touchscreen laptop also has a fine pointer and keeps desktop controls.
export const mobile =
  matchMedia('(pointer:coarse)').matches ||
  (navigator.maxTouchPoints > 1 && !matchMedia('(any-pointer:fine)').matches)
export const prefs = { ...defaults }
try {
  const saved = JSON.parse(localStorage.getItem('junction.v1') || '{}')
  Object.assign(prefs, saved)
  prefs.vertical = saved.vertical ?? prefs.mouse
} catch {}
// Phones start at 30 FPS once, including older saves. A later choice is kept.
if (!prefs.fpsSet) {
  if (mobile) prefs.frameMode = 1
  prefs.fpsSet = true
}
export const qualityLabels: Record<string, string> = {
  Auto: 'Auto',
  Low: 'Battery Saver',
  Medium: 'Balanced',
  High: 'High',
}
export const targetFps = () => (prefs.frameMode === 1 ? 30 : prefs.frameMode === 2 ? 45 : 60)
export function save() {
  if (location.hash === '#developer-test') return
  try {
    localStorage.setItem('junction.v1', JSON.stringify(prefs))
  } catch {}
}
export const $ = (id: string) => document.getElementById(id)!
export const fmt = (s: number) =>
  Math.floor(Math.ceil(s) / 60) + ':' + String(Math.ceil(s) % 60).padStart(2, '0')
export function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
}
