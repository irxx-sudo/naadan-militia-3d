# V1.5 Combat & Social · local and staging guide

Kappa Interactive · Local candidate. Leave the current public release in place until the provider and device checks in [verification](V15-VERIFICATION.md) pass.

## Start locally

Use Node 24 from the directory containing this package.json. For a fresh checkout run

~~~sh
npm ci
npm run build
npm test
HOST=127.0.0.1 PORT=2567 npm run play
~~~

Visit [the game](http://127.0.0.1:2567/). The packaged ZIP already has dist and server-dist. For that copy, run `npm ci --omit=dev` and `npm run play`. Use a normal full install to rebuild or test. No keys are needed for guest, bot and room-code play. For iPhone testing on trusted Wi-Fi, use `HOST=0.0.0.0 PORT=2567 npm run play` and open the Mac’s LAN IP on port 2567 in Safari. Use landscape. HTTP over LAN does not give the secure context needed for all PWA, OAuth or motion features.

## Account configuration

Use one dedicated Supabase project for testing. Confirm the free plan and quotas before creating it. The [pricing table](https://supabase.com/pricing) listed 50,000 monthly active users, 500 MB database space and 5 GB egress for Free at review. Monitor database growth, egress, Auth mail restrictions and project inactivity. The menu requests an inbox approximately every six seconds per active account and an extra page while reading a thread. Review load before opening registration. Do not enable a paid plan.

1. In the Supabase SQL editor run [001_social.sql](migrations/001_social.sql) once, then [002_supabase.sql](migrations/002_supabase.sql) once, in that order. Back up any existing data beforehand. The second migration links players to auth.users. Use the owner role for these migrations. Keep junction outside the exposed API schemas. Row-level security has no browser grants. Node uses the table owner connection. Do not add anonymous write policies.
2. Enable email/password and require email confirmation. In Auth URL configuration set the exact Site URL and add the origin with a trailing slash and with `/?recover=1` for each approved environment. For local testing those are `http://127.0.0.1:2567/` and `http://127.0.0.1:2567/?recover=1`. Use the corresponding HTTPS paths for staging. See [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) and [Auth limits](https://supabase.com/docs/guides/auth/rate-limits). Use the initiating browser for confirmation and recovery so PKCE can access the verifier. Check delivery to approved test addresses before inviting players.
3. For [Google sign-in](https://supabase.com/docs/guides/auth/social-login/auth-google), configure the consent screen and test users in Google Cloud. Create a Web OAuth client with the approved browser origins. Copy the exact callback displayed by Supabase’s Google provider, normally `https://PROJECT_REF.supabase.co/auth/v1/callback`, into Google's authorized redirect URIs. Enter the client ID and secret only in Supabase’s Google provider settings and enable the provider. Never put the Google secret in the game.
4. Use [.env.example](.env.example) as a name list. For a local configured run set the two public VITE values in an ignored .env.local before building. Give server-only variables to Node via a private environment or an ignored file outside this tree. For example, run `node --env-file="$HOME/.config/naadan/server.env" server-dist/index.mjs --play` after setting file permissions to 600. Avoid putting values in terminal history, chat, logs or version control.
5. Rebuild when the public config changes. Both public variables enable the sign-in screen. Enable them only after the server and providers are ready. Supabase stores the browser session. Profile reads and writes go to the same-origin Node API. Use the combined production service for account testing. A standalone Vite dev server has no social API.

| Variable | Scope | Value |
| --- | --- | --- |
| VITE_SUPABASE_URL | Build | Project HTTPS URL |
| VITE_SUPABASE_PUBLISHABLE_KEY | Build | Public publishable key |
| SUPABASE_URL | Server | Same project HTTPS URL |
| SUPABASE_SERVICE_ROLE_KEY | Server | Server-only service role key used by Auth admin |
| DATABASE_URL | Server | PostgreSQL connection URI from Connect, preferably the IPv4-compatible pooler, including percent-encoded credentials. Omit SSL query parameters so verified TLS settings apply |
| DATABASE_CA | Server | If required, the database CA certificate from the provider, as PEM with real newlines or escaped backslash-n |
| ADMIN_PASSWORD_HASH, ADMIN_ORIGIN | Server | Optional protected developer console. Use the hash procedure in README and the exact approved HTTPS origin. Leave unset to disable |
| ORIGINS | Server | Exact allowed browser origins separated by commas. Render's RENDER_EXTERNAL_URL is also accepted |

## Match and data boundaries

Use one Node process and one replica. Colyseus owns simulation and lobby membership. Guests share a code. Signed-in room leaders can restrict entry to invited accounts. Short-lived tickets are single use. A round ends back in the same room. A host can enable bot filling and team mode to place a group no larger than half of the room capacity on the same side. Rooms, tickets and transient squad text are in memory, so restarting drops active sessions.

**Open room to quick match** is a separate host opt-in for ready groups of up to four in joinable rooms with free seats. It publishes the room code to people searching for a match. Never reuse a code you need to keep private. Squad text pauses during search. Invite-only rooms stay unlisted. The host can cancel. In free-for-all the first challenger triggers a five-second countdown. Team play needs enough capacity for two equal groups and waits for as many challengers as there are party members. The original party stays together after the round. Challengers leave. This is single-server matchmaking with individual challengers.

PostgreSQL holds accounts, saved appearances, scalar preferences, friend links, filters, reports, invitations, messages and completed online results. Messages use 25-row pages and expire after 30 days, with cleanup on startup and hourly while running. Squad text is session only. Moderators must review junction.reports privately. Reports retain their reason after account deletion with deleted player references nulled. Decide a moderation and report-retention process before launch. Guest career values are imported into a separate personal save. Only server results earn online ranking XP. Private bot-filled matches count as online results. A failed match write logs an error without a durable retry queue.

## Render Free configuration for a future approved deployment

| Field | Value |
|---|---|
| Runtime and plan | Node, Free, one instance |
| Root directory | `game` in the existing repository. Leave blank if the extracted ZIP content itself is the repository root |
| Build | `npm ci --include=dev && npm run build` |
| Start | `npm run play` |
| Health | `/health` returns ok and version 1.5 |
| Environment | NODE_VERSION 24, NODE_ENV production, HOST 0.0.0.0. Use platform PORT. Add the account values above in the dashboard |
| Auto-deploy | Off |

Use the provider HTTPS origin for both browser and WebSocket traffic. Leave VITE_SERVER_URL unset. Do not use the old backend-only Dockerfile for this combined service. For a warm-server check measure /health separately from browser interaction. A sleeping server can delay the first HTML response. Cached clients retry an idempotent health probe for up to 90 seconds before matchmaking. Offline battle remains available from the cache.

Before switching traffic test real email, Google, recovery, delete, second-device saves, TLS, WSS, moderation and two independent clients on a staging origin. Verify installation from HTTPS, wait for the service worker to finish, reopen, disconnect, launch Offline battle and check the next update prompt. Test on real phones. Preserve the previous build for rollback and allow current matches to finish. Keep the same origin to preserve device saves. Restore the previous frontend and server together if necessary. Leave the new schema intact until a reviewed backup and migration decision.
