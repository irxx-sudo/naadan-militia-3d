import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import fs from 'node:fs'
const ff = createRequire(import.meta.url)('@ffmpeg-installer/ffmpeg').path
const sfx = {
  fire0: 'laserSmall_000',
  fire1: 'laserSmall_003',
  fire2: 'laserLarge_001',
  fire3: 'laserLarge_004',
  fire4: 'laserRetro_003',
  fire7: 'laserRetro_001',
  blast: 'explosionCrunch_001',
  shield: 'forceField_001',
  hit: 'impactMetal_002',
  ignite: 'thrusterFire_000',
  jet: 'spaceEngineSmall_000',
  boost: 'forceField_003',
  engine: 'engineCircular_002',
  load: 'inventory/metal-small2',
  pickup: 'inventory/coin',
  ui: 'inventory/metal-small1',
  step: 'inventory/cloth',
  land: 'inventory/cloth-heavy',
  fire5: 'battle/swing',
  wind: 'Wind.ogg',
  water: 'water.wav',
}
const list = {}
for (const [id, name] of Object.entries(sfx)) {
  const file = name.includes('.')
    ? name
    : name.includes('/')
      ? 'RPG Sound Pack/' + name + '.wav'
      : 'Audio/' + name + '.ogg'
  const zip = name.includes('.') ? '' : name.includes('/') ? 'rpg' : 'sci-fi-sounds'
  const input = zip
    ? execFileSync('unzip', ['-p', '../.qa/' + zip + '.zip', file], { maxBuffer: 6000000 })
    : fs.readFileSync('../.qa/' + file)
  execFileSync(
    ff,
    [
      '-loglevel',
      'error',
      '-y',
      '-i',
      'pipe:0',
      '-vn',
      '-ac',
      '1',
      '-ar',
      '32000',
      '-b:a',
      '80k',
      'public/sfx/' + id + '.mp3',
    ],
    { input },
  )
  list[id] = { url: '/sfx/' + id + '.mp3', source: file }
}
fs.writeFileSync('shared/sfx.json', JSON.stringify(list, null, 2))
