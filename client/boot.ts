import { $, prefs } from './settings'
import './beta.css'
import './v16.css'

const gate = document.createElement('main')
gate.id = 'gate'
document.body.append(gate)
const loading = $('loading')
loading.hidden = true

const names = ['Kunjumon', 'Ammini Amma', 'Driver Babu', 'Shibu']
const hasSupabase = !!(
  import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
)

function hasAccount() {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith('sb-') && k.endsWith('-auth-token'))
  } catch {
    return false
  }
}

function splash() {
  gate.innerHTML = `<div class="gate-art">
    <img class="mark" alt="Naadan Militia 3D" src="/art/logo.webp">
    <div class="gate-hero-pick">
      <div class="faces">${names
        .map(
          (n, i) =>
            `<button title="${n}" data-skin="${i}" aria-pressed="${prefs.skin === i}"><img alt="${n}" src="/art/${n.toLowerCase().replace(' ', '_')}.webp"></button>`,
        )
        .join('')}</div>
      <strong>${names[prefs.skin]}</strong>
    </div>
  </div>
  <section class="gate-card">
    <div class="gate-badge">V1.6.1 — PUBLIC BETA</div>
    <h1>Welcome Back, Soldier</h1>
    <p class="gate-sub">${import.meta.env.VITE_AUTH_MODE?.startsWith('team-') ? 'Email delivery is limited to team testers. Everyone can play as a guest.' : 'Battle at Naadan Junction'}</p>
    <div id="accountLink" class="gate-auth-actions">
      ${
        hasSupabase
          ? `${import.meta.env.VITE_AUTH_MODE === 'team-email' || import.meta.env.VITE_AUTH_MODE === 'email' ? '' : `<button class="gate-google" data-login="google">
               <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
               Continue with Google
             </button>`}
             <button data-login="email">Sign in with Email</button>`
          : `<button class="gate-notice" data-login="unconfigured">Account sign-in not configured on this server</button>`
      }
    </div>
    <div class="gate-divider"><span>OR</span></div>
    <button class="primary" data-go="home">Play as guest</button>
    <div class="gate-quick">
      <button data-go="offline">Offline battle</button>
      <button data-go="tutorial">Training ground</button>
    </div>
    ${
      hasSupabase
        ? `<p class="gate-new">New here? <button class="link-btn" data-login="create">Create account</button></p>`
        : ''
    }
    <p class="gate-legal">
      Guest progress stays saved in this browser.
      <button class="link-btn" data-legal="1">Terms &amp; Privacy</button><br>
      <span>KAPPA INTERACTIVE</span>
    </p>
  </section>`

  if (hasSupabase && (location.search || location.hash === '#signin' || /[#&]error=/.test(location.hash) || hasAccount())) {
    import('./account')
      .then((m) => m.restore(gate, start))
      .catch(() => {})
  }
}

function showLegal() {
  const d = document.createElement('dialog')
  d.className = 'socialBox legal-dialog'
  d.innerHTML = `<header><h2>Terms &amp; Privacy</h2><button id="closeLegal">Close ×</button></header>
    <p><b>Naadan Militia 3D V1.6.1 (Public Beta)</b> by Kappa Interactive saves guest progress, custom heroes, device-specific graphics preferences and control layouts locally in your browser.</p>
    <p>This is a web-based Public Beta (not yet on Google Play or the Apple App Store). When online accounts are enabled by the server operator, Supabase handles authentication and PostgreSQL stores only essential account data (identity, friends, limited private messages, hero configs, XP/rank aggregates and the 20 most recent match summaries).</p>
    <p>Device-specific graphics settings never sync across devices. Real-time match state stays in Colyseus server memory and is not streamed to the database.</p>`
  document.body.append(d)
  d.showModal()
  d.querySelector('#closeLegal')!.addEventListener('click', () => {
    d.close()
    d.remove()
  })
}

async function start(target: string) {
  gate.remove()
  loading.hidden = false
  document.body.dataset.entry = target
  try {
    await import('./main')
  } catch {
    retry()
  }
}

function retry() {
  $('status').innerHTML = 'Download interrupted <button id="retry">Retry</button>'
  $('retry').onclick = () => location.reload()
}

window.addEventListener('loaderror', retry)

gate.onclick = async (e) => {
  const b = (e.target as HTMLElement).closest('button')
  if (!b) return
  if (b.dataset.legal) {
    showLegal()
    return
  }
  if (b.dataset.skin) {
    prefs.skin = Number(b.dataset.skin)
    prefs.style = []
    // A hero choice before renderer detection must not look like a saved graphics choice.
    try {
      const stored = JSON.parse(localStorage.getItem('junction.v1') || '{}')
      localStorage.setItem('junction.v1', JSON.stringify({ ...stored, skin: prefs.skin, style: [] }))
    } catch {}
    splash()
    return
  }
  if (b.dataset.go) {
    start(b.dataset.go)
    return
  }
  if ('login' in b.dataset) {
    if (b.dataset.login === 'unconfigured') {
      const box = $('accountLink')
      if (!box.querySelector('.auth-info')) {
        const p = document.createElement('small')
        p.className = 'auth-info'
        p.textContent =
          'Set VITE_SUPABASE_URL & VITE_SUPABASE_PUBLISHABLE_KEY (see AUTHENTICATION-SETUP.md) to enable Google & email login. Guest play works fully offline.'
        box.append(p)
      }
      return
    }
    try {
      const account = await import('./account')
      account.login(gate, start, splash, b.dataset.login === 'create')
      if (b.dataset.login === 'google') gate.querySelector<HTMLButtonElement>('button[value="google"]')?.click()
    } catch {
      $('accountLink').append('Sign-in unavailable. Check your connection.')
    }
  }
}

if (['#qa', '#developer-test'].includes(location.hash)) start('home')
else splash()
