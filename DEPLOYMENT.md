# NAADAN MILITIA 3D V1.6.1 staging
Kappa Interactive · Mohamed Irshad Ibrahim

The [V1.4 site](https://naadan-militia-3d.onrender.com/) runs from main. Leave its branch, domain, secrets and service untouched. The independent [staging branch](https://github.com/irxx-sudo/naadan-militia-3d/tree/staging/v1.6.1) uses the repository root. Public promotion requires the owner's explicit approval following live tests.

## Reproduce locally

Use Node 24.18.0 (minimum 24.16 for UUIDv7). From the release directory with package.json run the following.

```sh
npm ci --include=dev
npm test
npm run build:server
npm run build:client
npm run play
```

Open [the local game](http://127.0.0.1:2567/). The ZIP already includes both builds. For that package use only `npm ci --omit=dev` and `npm run play`. Keep the tools/colyseus-id directory with the package. The packaged client uses its own origin. A hosted Pages build requires the staging endpoint at build time. Never put the ZIP, repository root or server-dist on Pages.

## Staging sequence

1. Check [Render](RENDER-DEPLOYMENT.md) and [the live backend](https://naadan-militia-3d-v161-staging.onrender.com/health). A guest server can be healthy without a database.
2. Use [Pages](CLOUDFLARE-DEPLOYMENT.md) for the static client. Copy its actual origin to Render. Check a guest match from a different browser.
3. Configure [Supabase](SUPABASE-SETUP.md), [Google](GOOGLE-OAUTH-SETUP.md) and [email](AUTHENTICATION-SETUP.md). Redeploy Render, then rebuild Pages with both public auth settings. Confirm database health and account flows.
4. Consult the [verification report](STAGING-VERIFICATION.md), [security review](SECURITY-REPORT.md) and [limits](HOSTING-AND-QUOTA-REPORT.md). Keep staging testing time-limited to protect shared free hours.

## Production gates

- [ ] Record exact Pages and Render deployment IDs, matching source commit, database schema and recovery snapshot. Verify a restore in isolation.
- [ ] Verify HTTPS, WSS and origin denials, no mixed content, manifest and icon, GLB and audio responses, no redirect loops, direct navigation and service worker updates on Pages.
- [ ] Verify live db true and authenticated registration, login, reset, account persistence and authorization with two independent users. Confirm public OAuth audience, SMTP and privacy disclosures.
- [ ] Run guest, private invite, social, 4v4, reconnect, sustained latency and graceful close tests with real players. Resolve unexplained disconnects.
- [ ] Test Safari on iPhone, Android Chrome, desktop, home-screen launch, audio, flight, thermal behavior, network loss and an offline reload.
- [ ] Verify billing limits, workspace hours and traffic. Obtain explicit release approval.

## Promotion and rollback

After approval only, record the current production commit and environment names securely, tag the verified commit and use a reviewed merge. Configure exact production origins on both sides, update authentication returns and invitation targets, and rebuild. Confirm the service worker cache identifier changes with the release and old clients update safely. Repeat the gates on production.

Keep the old URL serving V1.4 during evaluation. Later choices are a separate permanent Pages link or a reviewed temporary redirect from the old service for game pages only. Preserve invitation paths and query strings, API and socket routes, and account for installed workers on the old origin. Storage and login sessions stay tied to their original origin. No redirect has been applied.

For staging failure, stop new matches, drain rooms and restore the last known good Pages deployment and corresponding Render commit and settings. If none exists, suspend staging and leave V1.4 online. For production regression, restore the pre-release routing and V1.4 deployment from main (baseline cf3d757), roll back any frontend separately and verify health, cache update and private rooms. Never rewrite Git history or drop player tables. Preserve new data, prefer a compatible forward fix and authorize any database restore separately.
