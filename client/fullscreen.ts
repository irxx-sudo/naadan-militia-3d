// Fullscreen, PWA installation guide and landscape orientation helper.
// Respects browser gesture requirements and avoids repeating rejected requests.

const GUIDE_KEY = 'naadan.fullscreenGuideDismissed'

export function isStandalone(): boolean {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as any).standalone === true
  )
}

export function isIOS(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

export function isAndroid(): boolean {
  return /Android/i.test(navigator.userAgent)
}

export function canFullscreen(): boolean {
  const el = document.documentElement as any
  return !!(el.requestFullscreen || el.webkitRequestFullscreen)
}

export function isFullscreen(): boolean {
  const doc = document as any
  return !!(doc.fullscreenElement || doc.webkitFullscreenElement) || isStandalone()
}

export function isGuideDismissed(): boolean {
  try {
    return localStorage.getItem(GUIDE_KEY) === '1'
  } catch {
    return false
  }
}

export function dismissGuide(permanent = true) {
  if (!permanent) return
  try {
    localStorage.setItem(GUIDE_KEY, '1')
  } catch {}
}

let deferredPrompt: any = null
let rejected = false

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  deferredPrompt = e
})

export function hasInstallPrompt(): boolean {
  return !!deferredPrompt
}

export async function triggerInstallPrompt(): Promise<boolean> {
  if (!deferredPrompt) return false
  try {
    deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    deferredPrompt = null
    return choice?.outcome === 'accepted'
  } catch {
    return false
  }
}

export async function enterFullscreen(force = false): Promise<boolean> {
  if (isFullscreen()) return true
  if (!force && rejected) return false
  const el = document.documentElement as any
  const req = el.requestFullscreen || el.webkitRequestFullscreen
  if (!req) return false
  try {
    await req.call(el, { navigationUI: 'hide' })
    rejected = false
    try {
      await (screen.orientation as any)?.lock?.('landscape')
    } catch {}
    return true
  } catch {
    rejected = true
    return false
  }
}

export async function exitFullscreen(): Promise<void> {
  const doc = document as any
  try {
    if (doc.fullscreenElement) await doc.exitFullscreen()
    else if (doc.webkitFullscreenElement) await doc.webkitExitFullscreen()
  } catch {}
}

export async function toggleFullscreen(): Promise<boolean> {
  if (isFullscreen() && !isStandalone()) {
    await exitFullscreen()
    return false
  }
  return enterFullscreen(true)
}

export function bindFullscreenEvents(onChange: (active: boolean) => void) {
  const notify = () => onChange(isFullscreen())
  document.addEventListener('fullscreenchange', notify)
  document.addEventListener('webkitfullscreenchange', notify)
}

export function fullscreenGuideHTML(): string {
  const ios = isIOS()
  const android = isAndroid()
  const canInstall = hasInstallPrompt()
  const fsAvail = canFullscreen()
  return `<div class="fs-guide" role="dialog" aria-modal="true" aria-label="Play in fullscreen">
    <div class="fs-guide-inner">
      <img class="fs-logo" src="/art/logo.webp" alt="Naadan Militia 3D">
      <h2>Play in Fullscreen</h2>
      <p class="fs-sub">Best arcade experience on every device · No app store required</p>
      <div class="fs-cards">
        <article class="${ios ? 'fs-active' : ''}">
          <h3>iOS / iPhone</h3>
          <small>Safari → Share → Add to Home Screen</small>
          <ol>
            <li>Open game link in Safari</li>
            <li>Tap Share at the bottom</li>
            <li>Select <b>Add to Home Screen</b></li>
            <li>Launch Naadan Militia from Home Screen</li>
          </ol>
        </article>
        <article class="${android ? 'fs-active' : ''}">
          <h3>Android</h3>
          <small>Chrome → Menu (⋮) → Install App</small>
          <ol>
            <li>Open game link in Chrome</li>
            <li>Tap menu (⋮) in top-right</li>
            <li>Select <b>Install App</b> or <b>Add to Home Screen</b></li>
            <li>Launch directly in fullscreen</li>
          </ol>
          ${canInstall ? '<button class="primary fs-install" data-act="installPwa">Install App Now</button>' : ''}
        </article>
        <article class="${!ios && !android ? 'fs-active' : ''}">
          <h3>Desktop PC &amp; Mac</h3>
          <small>Fullscreen Button or F11</small>
          <ol>
            <li>Click the Fullscreen icon in the top bar</li>
            <li>Or press <b>F11</b> / <b>Ctrl+Cmd+F</b></li>
            <li>Enjoy mouse &amp; keyboard controls</li>
            <li>Press <b>Esc</b> anytime to exit</li>
          </ol>
        </article>
      </div>
      <div class="fs-rotate">Rotate your phone sideways to landscape mode for comfortable two-thumb touch gameplay.</div>
      <div class="fs-actions">
        <button data-act="dismissGuide">Continue without fullscreen</button>
        ${fsAvail ? '<button class="primary" data-act="acceptFullscreen">Enter Fullscreen</button>' : ''}
      </div>
      <label class="fs-remember"><input type="checkbox" id="fsRemember" checked> Do not show this guide again</label>
      <footer class="fs-foot">Kappa Interactive · WebGL Multiplayer</footer>
    </div>
  </div>`
}
