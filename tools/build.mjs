import { build } from 'esbuild'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
await build({
  entryPoints: ['server/start.ts'],
  outfile: 'server-dist/index.mjs',
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'esm',
  target: 'node22',
})
fs.copyFileSync('public/models/map_colliders.glb', 'server-dist/map_colliders.glb')
const files = fs
  .readdirSync('dist', { recursive: true })
  .filter(
    (p) => fs.statSync('dist/' + p).isFile() && p !== 'sw.js' && !p.split('/').some((n) => n.startsWith('.')),
  )
let hash = createHash('sha256').update(fs.readFileSync('tools/sw.js'))
for (const p of files) hash.update(p).update(fs.readFileSync('dist/' + p))
fs.writeFileSync(
  'dist/sw.js',
  fs
    .readFileSync('tools/sw.js', 'utf8')
    .replace('APP_VERSION', hash.digest('hex').slice(0, 12))
    .replace('CACHE_LIST', JSON.stringify(files.map((p) => '/' + p.normalize('NFC')))),
)
