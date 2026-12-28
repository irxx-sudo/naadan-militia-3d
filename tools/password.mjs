// Read from stdin, never argv.
import { scryptSync, randomBytes } from 'node:crypto'
const pieces = []
for await (const chunk of process.stdin) pieces.push(chunk)
const password = Buffer.concat(pieces)
  .toString()
  .replace(/\r?\n$/, '')
if (password.length < 14 || password.length > 256) throw Error('Use 14–256 characters')
const salt = randomBytes(16)
console.log(
  [
    'scrypt',
    salt.toString('hex'),
    scryptSync(password, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 }).toString('hex'),
  ].join('$'),
)
