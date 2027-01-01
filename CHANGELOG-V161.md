# NAADAN MILITIA 3D V1.6.1 — Public Beta Ready

Developer: **Kappa Interactive** · Upgrade from V1.6 — Mobile Revolution

## Key Changes

### 1. Separated Frontend / Backend Hosting Architecture
- **Cloudflare Pages** static frontend config: added `public/_headers` (immutable caching for `/assets/*`, `no-cache` for `/index.html`, `no-store` for `/sw.js`, security headers) and `public/_redirects` (SPA fallback).
- **Render** multiplayer backend config: updated `render.yaml` to deploy **server-only** (`npm run build:server` + `npm start`) in **Singapore** region for best Kerala / India latency.
- Added separated build scripts: `npm run build:client`, `npm run build:server`, and full `npm run build`.
- Updated `client/network.ts` and `client/account.ts` with `VITE_API_URL` / derived `apiBase` for clean cross-origin **Cloudflare Pages → Render** REST + WebSocket routing.
- Updated Service Worker (`tools/sw.js` `junction-161-`) to skip precaching the two large BGM MP3s (`11 MB` & `5.8 MB`) on first install; they cache automatically on first play.

### 2. Minimal, Idempotent Supabase Persistence
- Added purely additive migration `migrations/003_v161_beta.sql`:
  - `players.deaths`, `players.best_streak`, `players.updated_at`
  - Partial leaderboard index `players_leaderboard(xp desc, name) where not hidden`
  - `processed_games` idempotency guard preventing duplicate XP awards on retry/reconnect
  - Strict RLS & revoked public/anon/authenticated access
- Updated `server/social.ts`:
  - Short-lived 15s leaderboard cache (`topCache`) to cut free-tier Postgres reads
  - Idempotent `record()` with automatic **20-match-per-player retention pruning**
  - Free-tier pool tuning (`max: 4`, `idleTimeoutMillis: 30000`) and 90-day cleanup for `processed_games`
  - Client `save` strips device-specific graphics/display prefs so a Mac's `High` never forces `High` on an Android phone

### 3. Local Device Storage & Offline Resilience
- Added `client/store.ts` lightweight IndexedDB helper (with graceful fallback) for offline guest/account summary storage.
- Independent frontend stays usable (including full Offline Bot Battle) even when the Render backend is sleeping or returning 502.
- Honest connection statuses: `Connecting`, `Starting multiplayer server · allow a minute`, `Connected`, `Reconnecting`, `Server temporarily unavailable · Offline mode available`.

### 4. Graphics Default Improvement & `Auto` → `Recommended`
- Renamed user-facing **`Auto`** preset to **`Recommended`** across Settings, descriptions, tutorial, and reports (preserving backward migration from saved `'Auto'`).
- Updated first-launch default in `client/graphics.ts`: capable **iPhone / iPad / Mac / Windows & Desktop** default to **`High`**; **Android** and low-spec/software devices default to **`Recommended`**.
- Added one-time non-blocking onboarding tip when capable Apple/desktop devices launch on `High`, plus non-intrusive runtime slowdown suggestion (`Switch to Recommended` / `Keep Current Settings`).

### 5. Server Reliability & Public Beta Polish
- Upgraded `/health` to return `{ ok, version: '1.6.1', uptime, rooms, players, maintenance, db }`.
- Added explicit CORS + OPTIONS preflight middleware (restricted strictly to configured `ORIGINS`).
- Added graceful `SIGTERM` / `SIGINT` shutdown handlers.
- Added Public Beta labels, K/D & Best Streak on Local Profile, `Copy Player ID` on Account, and `Report a Bug / Feedback` button.
