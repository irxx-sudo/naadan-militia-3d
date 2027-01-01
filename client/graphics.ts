// Adaptive device-based graphics profiler and frame-time governor.
// "Recommended" retains the intelligent adaptive engine (legacy "Auto" maps cleanly to it).
// Never alters combat damage, hit detection, movement speed or fairness.
// Never fabricates device temperature or battery percentage measurements.

export type PresetName = 'Recommended' | 'Battery Saver' | 'Low' | 'Balanced' | 'High' | 'Ultra'

export const presetList: PresetName[] = [
  'Recommended',
  'Battery Saver',
  'Low',
  'Balanced',
  'High',
  'Ultra',
]

export const presetDescriptions: Record<PresetName, string> = {
  Recommended: 'Automatically adjusts graphics for your device.',
  'Battery Saver': 'Reduces power consumption and rendering workload.',
  Low: 'Prioritizes smooth gameplay.',
  Balanced: 'Balances visual quality and performance.',
  High: 'Enhanced graphics and visual effects.',
  Ultra: 'Maximum visual quality on supported devices.',
}

export function normalizePreset(raw: unknown): PresetName {
  if (raw === 'Auto') return 'Recommended'
  if (raw === 'Medium') return 'Balanced'
  if (typeof raw === 'string' && presetList.includes(raw as PresetName)) return raw as PresetName
  return 'Recommended'
}

export interface ProfileSpec {
  id: number // 0=Battery Saver/Low, 1=Balanced, 2=High, 3=Ultra
  label: Exclude<PresetName, 'Recommended'>
  targetFps: number
  dprCapMobile: number
  dprCapDesktop: number
  camFar: number
  shadowSize: number
  shadows: boolean
  anisotropy: number
  maxParticles: number
  envAnim: boolean
  pickupDistance: number
  farAnimDistance: number
  workload: 'Low' | 'Moderate' | 'High'
}

export const profiles: Record<Exclude<PresetName, 'Recommended'>, ProfileSpec> = {
  'Battery Saver': {
    id: 0,
    label: 'Battery Saver',
    targetFps: 30,
    dprCapMobile: 0.65,
    dprCapDesktop: 0.72,
    camFar: 135,
    shadowSize: 0,
    shadows: false,
    anisotropy: 1,
    maxParticles: 18,
    envAnim: false,
    pickupDistance: 22,
    farAnimDistance: 16,
    workload: 'Low',
  },
  Low: {
    id: 0,
    label: 'Low',
    targetFps: 30,
    dprCapMobile: 0.78,
    dprCapDesktop: 0.85,
    camFar: 160,
    shadowSize: 0,
    shadows: false,
    anisotropy: 1,
    maxParticles: 32,
    envAnim: false,
    pickupDistance: 28,
    farAnimDistance: 20,
    workload: 'Low',
  },
  Balanced: {
    id: 1,
    label: 'Balanced',
    targetFps: 45,
    dprCapMobile: 1.0,
    dprCapDesktop: 1.1,
    camFar: 220,
    shadowSize: 1024,
    shadows: true,
    anisotropy: 2,
    maxParticles: 64,
    envAnim: true,
    pickupDistance: 42,
    farAnimDistance: 32,
    workload: 'Moderate',
  },
  High: {
    id: 2,
    label: 'High',
    targetFps: 60,
    dprCapMobile: 1.25,
    dprCapDesktop: 1.4,
    camFar: 340,
    shadowSize: 2048,
    shadows: true,
    anisotropy: 4,
    maxParticles: 100,
    envAnim: true,
    pickupDistance: 54,
    farAnimDistance: 42,
    workload: 'High',
  },
  Ultra: {
    id: 3,
    label: 'Ultra',
    targetFps: 60,
    dprCapMobile: 1.5,
    dprCapDesktop: 1.75,
    camFar: 390,
    shadowSize: 2048,
    shadows: true,
    anisotropy: 8,
    maxParticles: 100,
    envAnim: true,
    pickupDistance: 68,
    farAnimDistance: 55,
    workload: 'High',
  },
}

export interface DeviceInfo {
  touch: boolean
  isApple: boolean
  isDesktop: boolean
  isAndroid: boolean
  width: number
  height: number
  dpr: number
  cores: number
  memoryGb: number | null
  webgl2: boolean
  maxTextureSize: number
  renderer: string
  reducedMotion: boolean
  softwareRenderer: boolean
  recommended: Exclude<PresetName, 'Recommended'>
  firstLaunchPreset: PresetName
  score: number
  method: 'hardware+webgl' | 'benchmark-fallback'
}

export function probeDevice(gl?: WebGLRenderingContext | WebGL2RenderingContext | null): DeviceInfo {
  const ua = navigator.userAgent || ''
  const plat = navigator.platform || ''
  const touch = matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints > 1
  const isAndroid = /Android/i.test(ua)
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (plat === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isMac = /Mac/i.test(plat) || /Macintosh/i.test(ua)
  const isApple = isIOS || isMac
  const isDesktop = !touch && !isAndroid && !/iPhone|iPod/i.test(ua)

  const dpr = Math.min(3, window.devicePixelRatio || 1)
  const cores = navigator.hardwareConcurrency || 0
  const memRaw = (navigator as any).deviceMemory
  const memoryGb = typeof memRaw === 'number' && Number.isFinite(memRaw) ? memRaw : null
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches

  let webgl2 = false
  let maxTextureSize = 2048
  let renderer = ''
  if (gl) {
    webgl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext
    try {
      maxTextureSize = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 2048
      const dbg = gl.getExtension('WEBGL_debug_renderer_info')
      renderer = dbg
        ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '')
        : String(gl.getParameter(gl.RENDERER) || '')
    } catch {}
  }
  const softwareRenderer = /swiftshader|llvmpipe|software|mesa offscreen|subzero/i.test(renderer)

  // Score device capability conservatively without depending on device names alone.
  let score = 0
  let signals = 0
  if (webgl2) score += 2
  if (maxTextureSize >= 8192) score += 2
  else if (maxTextureSize >= 4096) score += 1

  if (cores > 0) {
    signals++
    if (cores >= 8) score += 2.5
    else if (cores >= 6) score += 1.5
    else if (cores >= 4) score += 1
  }
  if (memoryGb !== null) {
    signals++
    if (memoryGb >= 8) score += 2.5
    else if (memoryGb >= 6) score += 1.5
    else if (memoryGb >= 4) score += 1
    else score -= 1
  }

  // Lightweight CPU micro-benchmark fallback when hardware hints are missing (e.g. Safari/iOS).
  let method: DeviceInfo['method'] = 'hardware+webgl'
  if (signals < 2) {
    method = 'benchmark-fallback'
    const t0 = performance.now()
    let acc = 0
    for (let i = 0; i < 60000; i++) acc += Math.sin(i * 0.017) * Math.cos(i * 0.031)
    const elapsed = Math.max(0.1, performance.now() - t0)
    if (acc === 123456789) score += 0
    if (elapsed < 4.5) score += 3.5
    else if (elapsed < 9) score += 2.2
    else if (elapsed < 16) score += 1.2
    else score += 0.2
  }

  if (softwareRenderer) score -= 3
  if (touch) score -= 1.2
  if (Math.min(innerWidth, innerHeight) * dpr > 1600 && touch) score -= 0.5

  let recommended: Exclude<PresetName, 'Recommended'> = 'Balanced'
  if (softwareRenderer || score < 2.2) recommended = 'Low'
  else if (score < 4.5) recommended = 'Balanced'
  else if (score < 7.2 || touch) recommended = 'High'
  else recommended = 'Ultra'

  // V1.6.1 First-launch preset default:
  // - Capable iPhone, iPad, Mac, and Desktop -> High
  // - Android or low-spec / software renderer -> Recommended
  const capableForHigh = !softwareRenderer && webgl2 && score >= 4.0 && maxTextureSize >= 4096
  const firstLaunchPreset: PresetName =
    (isApple || isDesktop) && capableForHigh ? 'High' : 'Recommended'

  return {
    touch,
    isApple,
    isDesktop,
    isAndroid,
    width: innerWidth,
    height: innerHeight,
    dpr,
    cores,
    memoryGb,
    webgl2,
    maxTextureSize,
    renderer: renderer.slice(0, 80),
    reducedMotion,
    softwareRenderer,
    recommended,
    firstLaunchPreset,
    score: Number(score.toFixed(2)),
    method,
  }
}

// Ring-buffer frame-time governor (zero per-frame heap allocations).
export class FrameGovernor {
  private readonly samples = new Float32Array(120)
  private readonly scratch = new Float32Array(120)
  private idx = 0
  private count = 0
  private slowStrikes = 0
  private fastStrikes = 0
  private lastSwitch = 0
  avgMs = 16.67
  p95Ms = 16.67
  low1Fps = 60
  avgFps = 60
  adaptiveStep = 0 // 0=base, 1=scaled down once, 2=low tier fallback

  reset() {
    this.idx = 0
    this.count = 0
    this.slowStrikes = 0
    this.fastStrikes = 0
    this.adaptiveStep = 0
    this.lastSwitch = performance.now()
  }

  push(frameMs: number) {
    if (!Number.isFinite(frameMs) || frameMs <= 0 || frameMs > 500) return
    this.samples[this.idx] = frameMs
    this.idx = (this.idx + 1) % this.samples.length
    if (this.count < this.samples.length) this.count++
  }

  compute() {
    if (this.count < 6) return
    let sum = 0
    for (let i = 0; i < this.count; i++) {
      const v = this.samples[i]
      this.scratch[i] = v
      sum += v
    }
    this.avgMs = sum / this.count
    this.avgFps = Math.round(1000 / Math.max(1, this.avgMs))
    const view = this.scratch.subarray(0, this.count)
    view.sort()
    this.p95Ms = view[Math.min(this.count - 1, Math.floor(this.count * 0.95))]
    const p99 = view[Math.min(this.count - 1, Math.floor(this.count * 0.99))]
    this.low1Fps = Math.round(1000 / Math.max(1, p99))
  }

  evaluate(
    nowMs: number,
    targetFps: number,
    currentDpr: number,
    minDpr: number,
    maxDpr: number,
  ): { nextDpr: number; dropQuality: boolean; restoreQuality: boolean } {
    this.compute()
    const out = { nextDpr: currentDpr, dropQuality: false, restoreQuality: false }
    if (this.count < 16 || nowMs - this.lastSwitch < 2800) return out

    const budgetMs = 1000 / targetFps
    const degraded = this.p95Ms > budgetMs * 1.28 || this.avgFps < targetFps * 0.8
    const comfortable = this.p95Ms < budgetMs * 1.04 && this.avgFps >= targetFps * 0.96

    if (degraded) {
      this.slowStrikes++
      this.fastStrikes = 0
      if (this.slowStrikes >= 2) {
        this.slowStrikes = 0
        this.lastSwitch = nowMs
        if (currentDpr > minDpr + 0.04) {
          out.nextDpr = Math.max(minDpr, Number((currentDpr - 0.1).toFixed(2)))
        } else if (this.adaptiveStep < 2) {
          this.adaptiveStep++
          out.dropQuality = true
        }
      }
    } else if (comfortable) {
      this.fastStrikes++
      this.slowStrikes = 0
      // Restore conservatively to prevent constant quality oscillation.
      if (this.fastStrikes >= 5 && nowMs - this.lastSwitch >= 9000) {
        this.fastStrikes = 0
        this.lastSwitch = nowMs
        if (this.adaptiveStep > 0) {
          this.adaptiveStep--
          out.restoreQuality = true
        } else if (currentDpr < maxDpr - 0.04) {
          out.nextDpr = Math.min(maxDpr, Number((currentDpr + 0.06).toFixed(2)))
        }
      }
    } else {
      this.slowStrikes = Math.max(0, this.slowStrikes - 1)
      this.fastStrikes = 0
    }
    return out
  }
}
