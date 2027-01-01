# Security Report — V1.6.1

## Secret Scan
- Ran pattern scan across `client/`, `server/`, `shared/`, `tools/`, `migrations/`, `public/`, `.env.example`, and `render.yaml`: **NO hardcoded JWTs, service-role keys, AWS keys, private keys, or Postgres connection strings with credentials found.**
- `.gitignore` excludes `.env`, `.env.local`, `.env.*` (except `.env.example`), `*.key`, `*.pem`, `*.log`, `dist/`, `server-dist/`, `node_modules/`.

## Authorization & Integrity Controls
- **Row Level Security (RLS)** enabled on all `junction.*` tables including new `processed_games`.
- `anon`, `authenticated`, and `public` roles have **zero direct access** to schema `junction`; all access flows through the server-verified Express/Colyseus backend.
- **Bearer JWT verification** via Supabase `auth.getUser(token)` before any `/api/social` operation.
- **Server-authoritative progression**: client `save` strips/ignores `xp`, `wins`, `kills`, `deaths`, `matches`, `best`; only `record()` increments competitive stats inside an idempotent guard.
- **Strict CORS & WebSocket origin validation** driven by `ORIGINS`.
- **Rate limits**: per-user API cap (12 req/s), message cooldown (900 ms), request cooldown (1.2 s), invite cooldown (2 s), report cooldown (10 s), WebSocket message cap (65 msg/s).
- **Security headers** on Cloudflare Pages (`X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: SAMEORIGIN`, restrictive `Permissions-Policy`).
- **Developer console** (`/developer`) remains completely disabled (404) unless `ADMIN_PASSWORD_HASH` (scrypt + random salt) is explicitly set on the server.
- **Safe text rendering**: player names, usernames, and private/squad messages are escaped with `esc()`.

## Production Recommendations
- Enable HTTPS/WSS everywhere (automatic on Cloudflare Pages & Render).
- Rotate `SUPABASE_SERVICE_ROLE_KEY` and `ADMIN_PASSWORD_HASH` periodically if operators change.
