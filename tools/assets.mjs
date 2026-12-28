import fs from 'node:fs'
import { homedir } from 'node:os'
import sharp from 'sharp'
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'))
const write = (p, v) => fs.writeFileSync(p, JSON.stringify(v, null, 2))
const docs = process.env.MEDIA_DIR || homedir() + '/Documents'
const save = (path, file) => {
  fs.mkdirSync('public/' + path.slice(0, path.lastIndexOf('/')), { recursive: true })
  fs.copyFileSync(file, 'public/' + path, fs.constants.COPYFILE_FICLONE)
  return '/' + path
}
const characters = ['kunjumon', 'ammini_amma', 'driver_babu', 'shibu']
const equip = read('../equipment/asset_manifest.json').assets
let models = {}
for (const id of characters) models[id] = save('models/' + id + '.glb', '../models/' + id + '.glb')
for (const m of equip) models[m.id] = save('models/' + m.id + '.glb', '../equipment/' + m.path)
for (const id of ['map', 'map_colliders'])
  models[id] = save('models/' + id + '.glb', '../environment/' + id + '.glb')
const audit = {}
for (const [id, file] of Object.entries(models)) {
  let b = fs.readFileSync('public' + file),
    g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)))
  const attrs = g.meshes.flatMap((m) => m.primitives.map((p) => g.accessors[p.attributes.POSITION]))
  audit[id] = {
    file,
    bytes: b.length,
    meshes: g.meshes.length,
    materials: g.materials.length,
    textures: g.images?.length || 0,
    joints: g.skins?.[0]?.joints.length,
    animations: g.animations?.map((a) => a.name),
    anchors: g.nodes.filter((n) => /Socket|Thruster|Grip|Support|Origin/.test(n.name)).map((n) => n.name),
    meshBounds: [0, 1, 2].map((i) => [
      Math.min(...attrs.map((a) => a.min[i])),
      Math.max(...attrs.map((a) => a.max[i])),
    ]),
  }
}
write('asset-audit.json', audit)
for (const name of [
  'display.woff2',
  'mono.woff2',
  'LICENSE-barlow.txt',
  'LICENSE-plex.txt',
  'LICENSE-three.txt',
  'LICENSE-rapier.txt',
])
  save('art/' + name, '../environment/assets/' + name)
save('art/LICENSE-kenney.txt', '../environment/assets/kenney/License.txt')
for (const id of characters)
  await sharp('../previews/' + id + '-portrait.png')
    .resize(196, 196, { fit: 'cover' })
    .webp()
    .toFile('public/art/' + id + '.webp')
const art = process.env.ART_DIR + '/'
const get = (id) => art + '/codex-clipboard-' + id + '.png'
await sharp(get('c3a9bbcf-c74a-4e3c-b05b-159cbfd82d72'))
  .resize(920)
  .webp({ quality: 94 })
  .toFile('public/art/logo.webp')
await sharp(get('87aa7d05-5c8d-41b0-8354-f219af9fedf2'))
  .resize(1920)
  .webp({ quality: 90 })
  .toFile('public/art/loading.webp')
const icon = get('f898ba3f-7ee8-4bc8-a827-c6e8ca6d6231')
for (let n of [180, 192, 512])
  await sharp(icon)
    .resize(n, n)
    .toFile('public/art/icon' + n + '.png')
await sharp(icon)
  .resize(382, 382)
  .extend({ top: 65, bottom: 65, left: 65, right: 65, background: '#131619' })
  .toFile('public/art/mask.png')
const files = fs.readdirSync(docs),
  menu = files.find((f) => /^(Main_)?menu_background_music\.mp3$/i.test(f))
const bgm = {
  menu: save('audio/' + menu, docs + '/' + menu),
  match: save('audio/gameplay audio loop.mp3', docs + '/gameplay audio loop.mp3'),
}
const byPrefix = {
  'അളിയാ, ഒന്ന്': 'need_help',
  'അളിയാ, ഒരു കവർ': 'cover_me',
  ഇവിടെ: 'hold_here',
  'എന്റെ കൂടെ': 'follow_me',
  എല്ലാരും: 'regroup',
  താങ്ക്സ്: 'thanks',
  'നമ്മള് ജയി': 'victory',
  പൊളി: 'nice_shot',
  ഫ്യൂവൽ: 'need_fuel',
  മുന്നിൽ: 'enemy_ahead',
  രണ്ടെണ്ണം: 'two_down',
  'വാ മച്ചാ': 'lets_go',
  'വാ, പിന്നോ': 'fall_back',
  വെടിയുണ്ട: 'need_ammo',
  സമയം: 'time_low',
  സൂക്ഷിച്ചോ: 'look_out',
  സോറി: 'sorry',
  ഹെൽത്ത്: 'need_health',
}
const dialogues = []
for (let file of fs
  .readdirSync(docs + '/Game_dialogues')
  .filter((f) => /\.mp3$/i.test(f))
  .sort()) {
  const phrase = file.split('v4_')[1].split('_2026')[0].trim().normalize('NFC')
  const id = Object.entries(byPrefix).find(([p]) => phrase.startsWith(p.normalize('NFC')))?.[1] ?? null
  const partial = !phrase.endsWith('!')
  dialogues.push({
    id,
    file,
    partial,
    subtitle: phrase + (partial ? '…' : ''),
    url: save('audio/Game_dialogues/' + file, docs + '/Game_dialogues/' + file),
  })
}
write('shared/dialogues.json', dialogues)
write('shared/manifest.json', {
  models,
  characters,
  equipment: equip.map((m) => m.id),
  bgm,
  markers: read('../environment/map_config.json').markers,
})
write('shared/navigation.json', read('../environment/navigation.json'))
console.log(
  'Dialogue IDs',
  dialogues.map((d) => d.id || d.subtitle),
)
