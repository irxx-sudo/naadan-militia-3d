import { boot } from '../server/index.ts'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
process.argv.push('--play')
const { server } = await boot(2567, '127.0.0.1')
try {
  for (const file of ['rooms', 'net']) {
    const child = spawn(process.execPath, ['tests/' + file + '.mjs'], {
      stdio: 'inherit',
      env: { ...process.env, URL: 'http://127.0.0.1:2567', SERVER: 'ws://127.0.0.1:2567' },
    })
    if ((await once(child, 'exit'))[0]) throw Error(file)
  }
} finally {
  await server.gracefullyShutdown(false)
}
