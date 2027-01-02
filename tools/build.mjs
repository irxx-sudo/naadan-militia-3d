import { build } from 'esbuild'
import fs from 'node:fs'
import { dirname } from 'node:path'
import { brotliCompressSync, constants } from 'node:zlib'
import { createHash } from 'node:crypto'

const args = process.argv.slice(2)
const clientOnly = args.includes('--client-only')
const serverOnly = args.includes('--server-only')

if (!clientOnly) {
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
}

if (serverOnly) {
  console.log('Server build complete: server-dist/index.mjs')
  process.exit(0)
}

for (const n of ['village', 'combat', 'controls', 'naadan-controls-atlas'])
  fs.rmSync('dist/art/' + n + '.png', { force: true })
const files = fs
  .readdirSync('dist', { recursive: true })
  .filter(
    (p) =>
      fs.statSync('dist/' + p).isFile() &&
      p !== 'sw.js' &&
      !p.startsWith('_') &&
      !p.split('/').some((n) => n.startsWith('.')),
  )
// macOS frequently enumerates decomposed filenames. Use Git's NFC paths on Linux
// and in the browser cache without changing any source recordings.
for (const path of files) {
  const canonical = path.normalize('NFC')
  if (canonical !== path && !fs.existsSync('dist/' + canonical))
    fs.renameSync('dist/' + path, 'dist/' + canonical)
}
const urls = files.map((path) => '/' + path.normalize('NFC'))
for (const { url } of JSON.parse(fs.readFileSync('shared/dialogues.json', 'utf8'))) {
  if (!urls.includes(url.normalize('NFC'))) throw Error('Missing dialogue file ' + url)
}
let hash = createHash('sha256').update(fs.readFileSync('tools/sw.js'))
for (const url of urls) hash.update(url).update(fs.readFileSync('dist' + url))
fs.writeFileSync(
  'dist/sw.js',
  fs
    .readFileSync('tools/sw.js', 'utf8')
    .replace('APP_VERSION', hash.digest('hex').slice(0, 12))
    .replace('CACHE_LIST', JSON.stringify(urls)),
)

// Precompress once during full/server builds instead of using CPU on the game loop.
if (!clientOnly) {
  fs.rmSync('server-dist/br', { recursive: true, force: true })
  let saved = 0
  for (const path of files) {
    if (!/\.(glb|js|css|json)$/.test(path)) continue
    const data = fs.readFileSync('dist/' + path)
    const br = brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } })
    if (br.length >= data.length) continue
    const out = 'server-dist/br/' + path
    fs.mkdirSync(dirname(out), { recursive: true })
    fs.writeFileSync(out, br)
    saved += data.length - br.length
  }
  console.log('Brotli savings across eligible assets:', saved, 'bytes')
} else {
  console.log('Client build complete: dist/ (', urls.length, 'files )')
}

// Pin browser connections to the configured deployment, including Supabase Auth.
const { loadEnv } = await import('vite')
const env = loadEnv('production', process.cwd(), 'VITE_')
const connections = new Set(["'self'"])
for (const [key, value] of Object.entries(env)) {
  if (!value) continue
  if (key === 'VITE_AUTH_MODE') {
    if (!['team-email', 'email', 'google-email', 'team-google-email'].includes(value)) throw Error('Unsupported sign-in mode')
    continue
  }
  if (!['VITE_SUPABASE_PUBLISHABLE_KEY','VITE_SUPABASE_URL','VITE_API_URL','VITE_SERVER_URL','VITE_FEEDBACK_URL'].includes(key))
    throw Error('Unexpected public environment variable name')
  if (key === 'VITE_SUPABASE_PUBLISHABLE_KEY') {
    if (!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(value)) throw Error('Use the Supabase publishable key')
    continue
  }
  if (key === 'VITE_FEEDBACK_URL') continue
  const url = new URL(value)
  const local = ['127.0.0.1','localhost'].includes(url.hostname) && !process.env.CF_PAGES
  if (url.href !== url.origin+'/' || (url.protocol !== (key==='VITE_SERVER_URL'?'wss:':'https:') &&
      !(local && url.protocol === (key==='VITE_SERVER_URL'?'ws:':'http:')))) throw Error('Invalid origin for '+key)
  connections.add(url.origin)
}
if (env.VITE_SERVER_URL) connections.add(new URL(env.VITE_SERVER_URL.replace(/^ws/,'http')).origin)
if (process.env.CF_PAGES && !env.VITE_SERVER_URL) throw Error('Pages requires the staging WSS URL')
if (!!env.VITE_SUPABASE_URL !== !!env.VITE_SUPABASE_PUBLISHABLE_KEY) throw Error('Incomplete public auth config')
const csp = "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; img-src 'self' data: blob:; media-src 'self' blob:; connect-src blob: data: "+[...connections].join(' ')
fs.writeFileSync('dist/_headers',fs.readFileSync('public/_headers','utf8').replace('/*\n','/*\n  Content-Security-Policy: '+csp+'\n'))
