# NAADAN MILITIA 3D V1.6.1 staging verification

**Decision — Limited testing only. Hold public release.** Guests and invited team testers can use the game. Google login passed with the owner account. Real inbox delivery, physical mobile tests and reliable latency still need sign-off.

[Play staging](https://naadan-militia-3d.pages.dev/) · [Server health](https://naadan-militia-3d-v161-staging.onrender.com/health) · [Staging source](https://github.com/irxx-sudo/naadan-militia-3d/tree/staging/v1.6.1)

## Deployment record

| Component | Verified state |
| --- | --- |
| Cloudflare Pages | Staging branch only, previews off. Frontend 964747b, deployment 2891f1ae-e8bd-4c85-9a97-be757f54437e succeeded. |
| Render Free | Singapore, single instance. Backend b3e80e6, deployment dep-dcsal9ei0phs73dj81ig live. Later changes did not change server behavior. |
| Supabase Free | Singapore, migrations 001–003 present. Health reported version 1.6.1 and database ready. |
| Production V1.4 | Main remained cf3d757. No promotion, production service changes, purchases or native builds. |

## Accounts and multiplayer

- **Google** — The owner completed the Chrome sign-in on build 6c21ce4. Supabase recorded a fresh Google login on the existing email identity. The same player name, level and prior match appeared, the URL cleared and 50 XP survived reload. Google is in External Testing with one listed tester. The staging page is publicly reachable. The first Pages build with Google and team email failed validation. The corrected validator accepts this combination. Simulated cancellation revealed an expired-link message. Build 964747b fixes it. Local tests covered both query and fragment denials, clearing the error, guest availability and valid recovery.
- **Hosted email authentication** — Supabase reports email enabled and confirmation required. A temporary account created via a [generated signup link](https://supabase.com/docs/reference/javascript/auth-admin-generatelink) could not log in before confirmation. Confirmation, password login, session refresh, logout and a recovery password change passed. Old passwords and used links failed. This test bypassed outbound mail. It does not verify the public signup form through an actual inbox.
- **Persistent identity and social access** — Three independent temporary identities received distinct player IDs. Hosted checks covered guest data, cloud hero records, stale revision rejection, attempted client XP and cross-account changes, request decline and acceptance, Malayalam text, unread count from one to zero, unrelated-account denial, block and hidden leaderboard entries. Temporary testers were removed. No player passwords or tokens are in this report.
- **Hosted browser checks** — Two Chrome contexts independently signed in, created profiles and exchanged private text through the deployed services. A custom hero saved from the editor reached Supabase. Reload restored the session. A separate fresh context opened an existing cloud hero under Heroes → Custom Heroes → Edit. These checks used local copies of the unchanged models, plus local artwork for the hero check, to isolate account behavior from slow asset downloads. No account or social responses were substituted in these runs.
- **Private and squad rooms** — Three automated authenticated WSS clients tested restricted invite, ready state, squad search, cancellation, requeue, third-player entry and an intentional disconnect followed by successful in-match reconnect. Before the polling change a full five-minute match delivered 4,500 state frames. All three histories and leaderboard entries matched the server award of 30 XP plus 10 per kill plus 60 for a win. Repeated invitation, matchmaking, presence, private message, reconnect and block checks on the new backend. These were automated players.
- **Browser coverage** — Local two-browser testing used test identity responses with real social handlers, PGlite and Colyseus. It passed guest migration, search, text escaping, invitations, squad chat, leader transfer, match return and recovery callback handling. A recovery query alone now fails. The SDK must return a recovery event for the matching player.

## Network and loading

| Scenario | Observation |
| --- | --- |
| Sleeping service | A health check took 21.285 seconds to become ready, with 9 seconds of reported uptime. A warm check took 576 ms. A simulated 502 recovered with one room creation. Account startup now reuses the health wait. |
| Full round | Ten application round trips after reconnect were 140–160 ms. |
| Concurrent asset downloads | Six replies arrived within the measurement window for ten probes, ranging from 596 to 2,616 ms. Late replies cannot be classified as packet loss. |
| Isolated retest on b3e80e6 | Room creation took 1,392 ms. Eight replies ranged from 147 to 203 ms, median 160 ms. An earlier isolated run had a 394.5 ms median. |

One fresh browser timed out after 145 seconds with 17 of 18 models loaded. Account creation had already succeeded. Updated the village map download to show progress and retry once after 35 seconds without progress or a transient failure. A parallel asset completion could erase the Retry button. An automated test on the production build now verifies recovery from one HTTP 503 and a visible Retry after two failures. Slow transfers that are still progressing can take longer. No regional latency or sustained capacity guarantee follows from these measurements.

## Data and security

The read-only audit after a test cleanup measured 12,187,315 bytes for the database and 417,792 bytes for game relations. All eight game tables had row-level security and the restricted runtime role had eight policies. Anonymous and authenticated client roles had zero direct game table privileges. The application validates the user's identity on the server. Production builds passed the credential pattern scan. This review covers the tested paths only.

The server now holds presence in memory with 40-second expiry. A continuously visible idle menu is estimated at 240 inbox calls and 480 SQL statements per hour, down from 600 calls and 1,800 statements. The tests verify read-only idle polling. Private chat avoids repeated reads of unchanged threads. Match state remains in memory. Saves use revisions and exclude device settings. Messages expire after 30 days and history is capped at 20 per player. No new media was uploaded to Supabase. Actual billed transfer, peak load and long-term retention remain unmeasured. Failed round writes lack a durable retry queue.

## Build, device tests and owner checks

Type checking and the production build passed with a large-chunk warning. All 29 automated cases passed. Chrome multitouch, orientation, chat, bot play and aiming passed. WebKit with an iPhone 13 profile and Chrome with a Pixel 7 profile passed the hosted guest, rotation, bot and aim paths. A further WebKit run reached the 110-second timeout. On 09bc70c the hosted iPhone simulation passed with real asset downloads. It showed 81% map progress at 75 seconds, so first load remains a concern. No physical phone was connected.

Firefox initially threw a spatial audio error because its audio listener lacked the position properties used for distance checks. The client now uses its existing listener coordinates. Local production tests on Firefox 162, WebKit 27.2 and Chrome 160 each passed more than 90 simulation ticks with movement and fire input, 39 loaded audio sources, running audio and no page errors. The test did not verify audible output. Run `node tests/spatial-browser.mjs` with the three browsers installed and `node tests/map-retry.mjs` after building.

Chrome installed and launched the hosted PWA on b3e80e6 in a disposable profile, with no reported install blockers. Offline reload and bot play passed after the worker controlled the page and 97 cache entries were ready. Going offline immediately during first download failed. The local build after the map fix also passed a cached offline match. Standalone window mode was not confirmed. The two large music loops are deferred and can be unavailable offline on first use. No speaker verification was performed.

**Live update on Chrome** — A simulated cancellation showed the corrected message on a fresh visit. A previously cached copy initially retained the old message. In the lobby, selecting **Update Ready · Reload** applied 964747b. Repeating the cancellation then showed the correct warning, the guest option and a clean URL. Reload restored the signed-in lobby and XP.

1. Follow the [Google test guide](GOOGLE-OAUTH-SETUP.md) with another approved tester for second-device ID checks, real cancellation and account switching. Avoid signing the owner out of other sessions.
2. Complete the [team inbox test](AUTHENTICATION-SETUP.md). Enable an approved free sender before inviting external email testers. [Supabase default mail](https://supabase.com/docs/guides/auth/auth-smtp) restricts delivery to project team addresses.
3. On iPhone Safari and Android Chrome, open the staging link. Rotate to landscape. Start a guest bot match, use movement, aim, fire and jetpack together, then return home. Install from the browser menu. Launch from the home screen, allow caching to finish, enable airplane mode, relaunch and start an offline match. Check sound, safe areas and background/resume.
4. Restore internet and test two consenting players on different networks. Confirm their IDs, saved outfits, invitation, private messages and match results. Switch Wi-Fi to cellular during a private match and record reconnection and latency. Test sustained play and recovery after the free service sleeps.
5. Review service quotas, privacy disclosures, backup and rollback. Keep V1.4 intact pending explicit approval.

See also [database audit](DATABASE-OPTIMIZATION-REPORT.md), [security](SECURITY-REPORT.md), [network tests](MULTIPLAYER-VERIFICATION.md) and [release gates](DEPLOYMENT.md).
