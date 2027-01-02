# Staging security verification

## Tested or inspected

- Scanned tracked names, sizes and non-media source and build content for credential patterns, private keys, secret database URLs and accidental archives. No matches in the release scan. Pattern matching is limited. Runtime media stayed binary. Git ignores private env files, signing files, backups, recordings, dependency trees and generated builds.
- Clean installation and npm audit checks for runtime and development dependencies reported zero known advisories after dependency corrections. A local compatibility package preserves Colyseus' callable nanoid interface. Recheck after dependency changes.
- Production CORS and WebSocket checks use explicit origins. Originless connections are possible for non-browser clients. Server authorization still applies. The Pages build generates a restrictive CSP with specific connection origins. The social client rejects HTTP redirects, times out and checks identity. Only a publishable Supabase key is accepted in the public build.
- Local developer tests covered origin checks, authentication, session cookie, CSRF, throttling, action bounds, audit, logout and maintenance. No developer credential was provisioned in staging. Keep access disabled unless the owner configures a hash privately.
- Local tests covered server combat, client state rejection, rank protection, duplicate reward denial, RLS, blocking, private thread access, one-use room tickets, stale revisions and safe rendering of test messages. The social endpoint accepts a 32 KB JSON body, checks a confirmed identity via Supabase Auth, and limits requests per user after validation. Additional operation cooldowns apply. No unauthenticated competitive result endpoint exists.

## Remaining exposure

Live staging used three disposable accounts. A third account was denied the private thread. Stale saves failed, cross-user ID and ranked XP overrides had no effect, and blocking revoked access. Direct client table privileges were absent. Local browser tests covered recovery, literal Unicode and markup rendering. A reset now requires the SDK recovery event and matching session. A query string alone cannot open the reset form.

Public provider authorization, operational rate limits, administrator provisioning, message retention under real traffic and third-party OAuth consent remain unverified. In-process limits reset on restart. Token validation precedes the per-user limiter and can consume provider capacity. Test session revocation and cross-account switching before opening registration. Avoid exposing personal details in QA, screenshots or logs. A public guest staging link can receive traffic. Monitor shared free limits and restrict the test window. This review is not a penetration test or certification.
