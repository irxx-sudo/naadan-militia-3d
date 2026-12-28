import { resolve, sep } from 'node:path'
// Intercept built files in the test browser without starting a web server.
export async function openGame(p, local = process.env.LOCAL_DIST, advanced = false) {
  if (advanced)
    await p.addInitScript(() => localStorage.setItem('junction.v1', JSON.stringify({ touchMode: 1 })))
  if (!local) return p.goto((process.env.URL || 'http://localhost:2567') + '/#qa')
  await p.route('http://game.test/**', (r) => {
    const path = decodeURIComponent(new URL(r.request().url()).pathname)
    const file = resolve('dist', path === '/' ? 'index.html' : '.' + path)
    return file.startsWith(resolve('dist') + sep)
      ? r.fulfill({ path: file }).catch(() => r.abort())
      : r.abort()
  })
  await p.goto('http://game.test/#qa')
}
