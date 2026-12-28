import { ai, guns, rules, support } from './config'
import { multiplier } from './regions'
const options = new Map<
  string,
  { obj: Record<string, number>; key: string; lo: number; hi: number; inverse: boolean }
>()
function register(section: string, obj: object, key: string, lo: number, hi: number, inverse = false) {
  options.set(section + '/' + (inverse ? 'shots per second' : key), {
    obj: obj as Record<string, number>,
    key,
    lo,
    hi,
    inverse,
  })
}
guns.forEach((g, i) => {
  if (i === 6) return
  register(g.name, g, 'dmg', 1, 120)
  register(g.name, g, 'rate', 0.5, 25, true)
  if (i !== 5) {
    register(g.name, g, 'cap', 1, 150)
    register(g.name, g, 'reload', 0.2, 8)
  }
})
Object.keys(multiplier).forEach((k) => register('Hit region', multiplier, k, 0.1, 3))
for (const [k, lo, hi] of [
  ['walk', 1, 6],
  ['run', 5, 12],
  ['thrust', 16, 60],
  ['fuel', 50, 200],
  ['duration', 1, 8],
  ['lockout', 1, 20],
] as const)
  register('Movement', rules, k, lo, hi)
for (const k of Object.keys(ai))
  register('Bots', ai, k, k === 'difficulty' || k === 'flight' || k === 'jump' ? 0 : 0.5, 2)
for (const [k, lo, hi] of [
  ['cone', 0.25, 1.5],
  ['strength', 0, 1.3],
  ['tracking', 0.02, 0.22],
  ['distance', 10, 60],
] as const)
  register('Aim', support, k, lo, hi)
export const bounds = Object.fromEntries([...options].map(([id, v]) => [id, [v.lo, v.hi]]))
export function balance() {
  return Object.fromEntries(
    [...options].map(([id, { obj, key, inverse }]) => [id, inverse ? 1 / obj[key] : obj[key]]),
  )
}
export const factory = balance()
export function tune(input: Record<string, number>) {
  if (!input || typeof input !== 'object') return false
  const list = Object.entries(input)
  for (const [id, value] of list) {
    const o = options.get(id)
    if (
      !o ||
      !Number.isFinite(value) ||
      value < o.lo ||
      value > o.hi ||
      (['cap', 'difficulty'].includes(o.key) && !Number.isInteger(value))
    )
      return false
  }
  for (const [id, value] of list) {
    const { obj, key, inverse } = options.get(id)!
    obj[key] = inverse ? 1 / value : value
  }
  rules.burn = rules.fuel / rules.duration
  rules.recharge = rules.fuel * 0.3
  rules.restart = rules.fuel * 0.2
  return true
}
