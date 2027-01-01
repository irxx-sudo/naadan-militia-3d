# Render Multiplayer Backend Deployment — V1.6.1

Retains the existing Node.js + Colyseus authoritative server on Render (**free tier**). No paid upgrade required for beta testing.

## Configuration (`render.yaml`)
- **Runtime:** Node (`>=24.0.0 <25.0.0`)
- **Region:** `singapore` (closest Render region for Kerala / India latency)
- **Plan:** `free` (512 MB RAM, 0.1 CPU, 750 hrs/month, sleeps after 15 min idle)
- **Build command:** `npm ci --include=dev && npm run build:server`
- **Start command:** `npm start` (`node server-dist/index.mjs`)
- **Health check:** `/health`

## Required Private Environment Variables (Render Dashboard)
```env
NODE_ENV=production
HOST=0.0.0.0
ORIGINS=https://naadan-militia-3d.pages.dev,https://naadan-militia-3d.onrender.com
```
Optional (enable online accounts, friends & rankings):
```env
SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<private-service-role-key>
DATABASE_URL=postgres://postgres.<ref>:<password>@aws-0-ap-south-1.pooler.supabase.com:6543/postgres
```

## Investigating Previous 502 Bad Gateway Errors
Common causes on Render free tier and mitigations included in V1.6.1:
1. **Cold start (~50–60s after 15 min idle):** Frontend now lives independently on Cloudflare Pages, shows *"Starting multiplayer server · allow a minute"*, retries `/health` safely, and keeps **Offline Bot Battle** playable immediately.
2. **Missing/mis-matched `ORIGINS`:** V1.6.1 adds explicit CORS + `OPTIONS` preflight handling scoped to `ORIGINS`.
3. **Unclean shutdowns / hanging sockets:** Added `SIGTERM` / `SIGINT` graceful shutdown handlers.
4. **Heavy static build on free RAM:** `npm run build:server` skips Vite client bundling & Brotli compression on Render, cutting build RAM & time dramatically.
5. **Health visibility:** `/health` reports `{ ok, version, uptime, rooms, players, maintenance, db }` without exposing secrets.

## Rollback
In Render → Events / Deploys, roll back to the previous deploy commit. Keep the existing live V1.4 service untouched until staging passes all checks.
