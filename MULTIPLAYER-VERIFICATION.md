# Multiplayer Verification — V1.6.1

## Architecture
- **Frontend:** Static Cloudflare Pages (`VITE_SERVER_URL` → `wss://...`, `VITE_API_URL` → `https://...`).
- **Backend:** Node.js 24 + Colyseus authoritative room server (`server/index.ts`).
- **Tick Rate:** Fixed 30 Hz authoritative simulation, 15 Hz snapshots.
- **Cross-Origin:** Explicit CORS + `OPTIONS` preflight + WebSocket `verifyClient` scoped to `ORIGINS`.

## Verified Locally
- **Colyseus two-client authority test (`tests/authority.test.ts`):** passed — shared pickups, synced damage/score, rematch.
- **Opt-in squad queue test (`tests/casual.test.ts`):** passed — host restrictions, cancellation, 2v2 teams, return to party.
- **Server health endpoint (`/health`):** verified `ok: true`, `version: '1.6.1'`, `uptime`, `rooms`, `players`, `maintenance`, `db`.
- **Backend-down / offline resilience:** entry screen, lobby, and Offline Bot Battle remain playable independently of backend availability; connection UI honestly reports `Starting multiplayer server` / `Server temporarily unavailable · Offline mode available`.
- **Graceful shutdown:** `SIGTERM` / `SIGINT` invoke `server.gracefullyShutdown(false)`.

## Still Pending on Staging
- Cross-origin WSS test from `https://*.pages.dev` to `https://naadan-militia-3d.onrender.com` on real iPhone Safari & Android Chrome.
- Real-world high-latency / packet-loss / Wi-Fi-to-4G handoff testing.
