// Individual sole impacts plus granular scuff, surface resonances and splash.
export const textures = {
  road: [112, 0.1, 0.06, 28],
  soil: [75, 0.05, 0.1, 54],
  grass: [62, 0.04, 0.14, 110],
  concrete: [142, 0.13, 0.045, 8],
  tile: [360, 0.22, 0.074, 12],
  wood: [185, 0.33, 0.12, 6],
  water: [83, 0.04, 0.21, 78],
  floor: [233, 0.18, 0.071, 3],
}
export type Surface = keyof typeof textures
export function footsteps(ctx: BaseAudioContext) {
  const bank = new Map<string, AudioBuffer>()
  for (const [key, [freq, ring, decay, grains]] of Object.entries(textures))
    for (let v = 0; v < 4; v++) {
      const sr = ctx.sampleRate,
        b = ctx.createBuffer(1, Math.ceil(sr * 0.36), sr),
        a = b.getChannelData(0)
      const toe = 0.048 + Math.random() * 0.027
      let low = 0,
        mid = 0
      for (let i = 0; i < a.length; i++) {
        const t = i / sr,
          r = Math.random() * 2 - 1
        low += 0.019 * (r - low)
        mid += 0.29 * (r - mid)
        for (const start of [0, toe]) {
          const s = t - start
          if (s < 0) continue
          const thump = (low * 2 + mid * 0.26) * Math.exp(-s / 0.035)
          const resonant = ring * Math.sin(2 * Math.PI * freq * (1 + 0.02 * v) * s) * Math.exp(-s / decay)
          a[i] +=
            (start ? 0.54 : 1) *
            Math.min(1, s * 1200) *
            (thump + resonant + (r - mid) * 0.14 * Math.exp(-s / 0.008))
        }
      }
      for (let j = 0; j < grains; j++) {
        const i = Math.floor(Math.random() ** 2 * sr * decay * 1.2),
          hz = 350 + Math.random() * 3200,
          g = 0.016 + Math.random() * 0.068
        let filter = 0
        for (let k = 0; k < 0.026 * sr && k + i < a.length; k++) {
          const s = k / sr
          filter += 0.45 * (Math.random() * 2 - 1 - filter)
          a[k + i] +=
            g * Math.exp(-s / 0.006) * (key === 'water' ? Math.sin(6.28 * hz * s * (1 + 15 * s)) : filter)
        }
      }
      bank.set(key + v, b)
    }
  return bank
}
