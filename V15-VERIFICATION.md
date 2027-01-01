# V1.5 verification and performance report

Kappa Interactive · Local candidate. The production build passed. Public V1.4 was left untouched. No real player accounts were needed or created.

## Regression results

| Coverage | Observed locally |
| --- | --- |
| Production | TypeScript, Vite and server build passed. The combined service returned the game HTML and health version 1.5. Vite warned about two large deferred chunks. |
| Automated suite | 28 passed, 0 failed, 0 skipped. Includes authoritative hits and scoring, pickups, rematch, party rules, SQL and the movement tests below. |
| Simulation and camera | Identical fixed-step results at 20, 30, 60, 90, 120 and 144 simulated render FPS. Checked bus, autorickshaw, roof landing, camera clearance and firing from behind cover. A proposed lateral ADS change broke two alignment checks. Restoring the shared shot ray while keeping the closer camera resolved both. |
| Heroes and equipment | Browser checks covered Kunjumon, Ammini Amma, Driver Babu and Shibu, muzzle and jet attachments, gallery equipment, saving a custom hero and reloading. Ranged convergence tested on each rig including elevated shots. |
| Combat and bots | Jet exhaustion, cooldown, holding through refill, reload cancellation, head and body hits, protection and recovery passed. Seven bots completed a simulated five-minute round. In a seeded movement run, engaged moving bots spent about 80%, 83% and 92% of sampled time grounded on Easy, Normal and Hard. |
| Desktop and training | F and J each used one round per tap. K aim, L reload, sprint, 9 and I switching passed. Keyboard-only turning, rooftop landing, target damage, sniper, pickups, radio, respawn, guided match with accelerated end, binding conflict, remap, pause and resume passed. |
| Simulated mobile | Two concurrent touch inputs drove movement, flight, aim and fire. Cancellation, tap firing, control drag and saved layout passed. No layout issues in 36 combinations of two-, three- and four-finger layouts, scales 0.8/1/1.24 and 568×320, 844×390, 932×430 and 1024×768 viewports. These were Chrome simulations. |
| Network | Two production browser clients replicated a custom jetpack, aim, movement and a Malayalam call. The clock continued during online pause. Separate network tests covered reconnect, host migration, public matchmaking, eight clients in 4v4 and ninth-seat rejection. |
| Squad search | Two browsers tested opt-in, cancellation, a second search, quick join and automatic start. The server suite checked host restrictions, 2v2 sides and return to the original party. |
| Social | Two independent Chrome contexts with different local test identities passed guest import, search, request and acceptance, private messaging including Malayalam, emoji and HTML-like text, invite-only entry, animated roster, outfit synchronization, squad chat, leadership, ready and start, session restoration, accelerated round end, same-room return and kick. |
| Database | Embedded PostgreSQL (PGlite) ran 001_social.sql and the application handlers. Checks included player identity, account saves, private thread authorization, unread state, throttling, blocking, invites, server history and deletion cascades. |
| Developer console | Local test passed origin, sign-in, session cookie, CSRF, bounds, maintenance, preview, isolated test match, logout, throttling and audit checks. |
| Offline | 98 cache entries observed. Reloading with Chrome network disabled and starting a bot match passed. |

The social browser test intercepted authentication and API requests, using local identities with the actual social handlers, embedded database and local Colyseus server. This exercises the UI and application logic. It cannot validate the provider, production bearer-token path or hosted database permissions.

## Performance benchmark

One run in headless desktop Chrome via Playwright, 1180×680, with SwiftShader allowed. Node 24 served a production build on warm loopback. Measurements were taken after renderer changes and before the final party-search work. They describe this machine and run only.

| Measurement | Result |
| --- | ---: |
| Navigation to completed first hero click | 104 ms |
| Initial resource transfer, excluding HTML | 743,950 B across 12 entries |
| Guest selection through skipping welcome to full home | 1,387 ms |
| Low preset rendered width | 885 px |
| One minute strafing in offline battle | 30 of 30 samples reported 30 FPS |
| Browser task time change | 4.585 s |

The entry check found no model, gameplay, graphics or physics module requests before selection. The initial JS bundle was 5.13 kB (2.64 kB gzip). The deferred graphics and physics chunks were 596 kB and 4.33 MB before compression. The map was 10,243,596 bytes raw and 2,329,141 bytes with Brotli. Build-time savings across eligible files were 16,450,608 bytes. Individual clients download only the files they request, so this total does not measure first-load savings.

| Counter | Before | After |
| --- | ---: | ---: |
| JS heap bytes after forced garbage collection | 16,732,928 | 17,886,328 |
| DOM nodes | 233 | 243 |
| Draw calls in sampled frame | 78 | 87 |
| Triangles in sampled frame | 192,965 | 205,437 |
| Geometries | 74 | 78 |
| Textures | 29 | 36 |

FPS was sampled every two seconds from the rounded game counter. This does not establish a frame-time percentile. Renderer snapshots depend on visibility and spawn state. The heap grew by about 1.1 MiB. Two snapshots cannot establish a leak or rule one out. Task time is not device CPU utilization. There was no direct GPU, battery or temperature measurement.

## Required before public rollout

- Follow [deployment and provider setup](DEPLOYMENT.md). Verify 002_supabase.sql, database TLS and grants, Google consent, email confirmation, password recovery, token refresh, cross-device saves, account deletion and real signed-in multiplayer against a private staging instance. Verify presence, unread notifications, blocking and moderation with real provider sessions.
- Test HTTPS, WSS, cold starts, installation and upgrade from an existing V1.4 PWA with a saved profile. Recheck access to a cached bot match with no network. Review matchmaking capacity, database quotas, moderation and failed result writes.
- Check real iPhone Safari, budget Android, tablet, Windows mouse and Mac trackpad. Verify audio, motion permission, touch comfort and Malayalam glyphs. Measure frame times, memory and heat over longer matches at each preset. No physical-device or thermal improvement claim is supported by this run.

## Repeat locally

Use a full install and Chrome. Run the following from the package folder with ports 2567, 2685 and 2693 available. The social browser harness uses local test responses only.

~~~sh
npm ci
npm run build
npm test
node --import tsx tests/social-browser.mjs
node --import tsx tests/developer.mjs
node tests/access.mjs
HOST=127.0.0.1 PORT=2685 npm run play
~~~

Leave the service running and in a second terminal in the same folder run

~~~sh
export URL=http://127.0.0.1:2685
node tests/queue.mjs
node tests/rooms.mjs
SERVER=ws://127.0.0.1:2685 node tests/net.mjs
SAMPLES=30 node tests/beta.mjs
~~~
