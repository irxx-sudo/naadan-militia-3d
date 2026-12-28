// Original mono one-shots. Cache the pressure transient, pitched body,
// short reflections and mechanical return, then vary playback per trigger.
const profiles: Record<string, number[]> = {
  fire0: [0.31, 148, 0.83, 0.038, 0.066],
  fire1: [0.19, 208, 0.76, 0.023, 0.046],
  fire2: [0.55, 93, 1, 0.081, 0.17],
  fire3: [0.6, 64, 0.41, 0.099, 0.11],
  fire4: [0.76, 113, 0.98, 0.05, 0.24],
  fire7: [0.49, 174, 0.28, 0.106, 0.095],
  hit: [0.11, 890, 0.43, 0.015, 0.026],
}
export function shots(ctx: BaseAudioContext) {
  const bank = new Map<string, AudioBuffer>()
  for (const [id, [length, hz, edge, decay, click]] of Object.entries(profiles)) {
    const rate = ctx.sampleRate,
      buffer = ctx.createBuffer(1, Math.ceil(rate * length), rate),
      out = buffer.getChannelData(0)
    let low = 0,
      mid = 0,
      peak = 0.001
    for (let i = 0; i < out.length; i++) {
      const t = i / rate,
        noise = Math.random() * 2 - 1
      low += 0.034 * (noise - low)
      mid += 0.42 * (noise - mid)
      const thump =
        Math.sin(6.283 * hz * (0.69 * t + 0.011 * (1 - Math.exp(-t * 135)))) * Math.exp(-t / decay)
      const crack = (noise - mid + 2 * mid - 2 * low) * Math.exp(-t / (decay * 0.6))
      const tail = (low * 3 + mid * 0.22) * Math.exp((-t * 5) / length)
      const latch = t < click ? 0 : Math.exp(-(t - click) * 124) * (0.46 * noise + 0.22 * Math.sin(t * 13200))
      const sample = Math.tanh(1.6 * (edge * crack + 0.62 * thump + 0.75 * tail + latch))
      out[i] = sample * Math.min(1, i / 10, (out.length - i) / 256)
      for (const [lag, weight] of [
        [0.032, 0.18],
        [0.071, 0.11],
        [0.109, 0.062],
      ]) {
        const j = i - Math.round(lag * rate)
        if (j >= 0) out[i] += weight * out[j] * Math.min(1, (out.length - i) / 512)
      }
      peak = Math.max(peak, Math.abs(out[i]))
    }
    for (let i = 0; i < out.length; i++) out[i] *= 0.88 / peak
    bank.set(id, buffer)
  }
  return bank
}
