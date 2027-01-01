# NAADAN MILITIA 3D V1.6.1 verification

**Guest staging is available. Public release is on hold.** [Play the Pages build](https://naadan-militia-3d.pages.dev/) · [Render health](https://naadan-militia-3d-v161-staging.onrender.com/health) · [Release gates and rollback](DEPLOYMENT.md)

## Live staging

- GitHub repository irxx-sudo/naadan-militia-3d, branch staging/v1.6.1. V1.4 remains on main at cf3d757. The original source and Git baseline have private backups outside the distributable.
- Git-connected Pages deployment 2542e61 reported success. Only the staging branch is enabled, previews disabled. The earlier f13736f build cached a redirected /index.html. Chrome then failed to reload offline with 97 entries. The fix caches / directly. The new hosted build passed offline reload and started a bot match. It also passed keyboard firing, aiming, reload, sprint and switching. Audio state reached running with 39 sources in a muted automated browser. This does not verify speaker output.
- HTTPS root, recovery query, invitation query, worker, manifest, two icons and maskable icon returned 200. Recovery and invitation URLs returned HTML. There were intermittent network resets on initial command-line header checks. Retry succeeded. The root document revalidates and the CSP included HTTPS and WSS for the staging service. Mobile Chrome emulation passed portrait, landscape, simultaneous touches and chat. A real installed iPhone PWA is untested.
- Render Singapore Free is live on f13736f. Changes through 2542e61 since then are client worker and test only. Backend URL is https://naadan-militia-3d-v161-staging.onrender.com. The verified health response after the origin update was `{"ok":true,"version":"1.6.1","uptime":31,"rooms":0,"players":0,"maintenance":false,"db":false}`. Database-backed services are unavailable. The server checks schema connectivity when configured.
- [Network results](MULTIPLAYER-VERIFICATION.md) cover two real browser processes over WSS, eight automated clients in a separate test, one 502 recovery and unresolved latency. [Authentication](AUTHENTICATION-SETUP.md) requires a live Supabase project, SMTP and Google OAuth. No real user sign-in, email delivery or human matches have been verified.

## Local evidence

- Clean install, type checking and separate production builds succeeded with Node 24.18.0. The client produced a nonfatal large-chunk warning. Server output was 950,848 bytes across two files. The package contains the original runtime media, local combined client and server, source, lockfile, tests, SQL and operating guides.
- 29 of 29 automated cases passed with zero skips. Coverage includes deterministic movement across 20–144 rendered FPS, obstacles, jetpack lockout, line of sight, assisted aiming, combat authority, bots, rooms, rematch, graphics defaults and SQL.
- Standalone checks covered matchmaking, Chrome gameplay, private rooms, simulated touch, control presets, custom heroes, board, tracking, access, guided play, bot movement, full matches, developer access and split hosting. Old selectors for the controls tab, layout grid and fullscreen guide were updated. The HUD overlay blocked actual editor input and was fixed. A combined rerun passed all 36 layout cases. [Graphics and performance](GRAPHICS-VERIFICATION.md) details test scope.
- The social browser test intercepted identity and API traffic with test users. It used real social handlers with local PGlite and Colyseus for guest migration, search, acceptance, Unicode messages, restricted lobby, custom appearance, squad chat, host transfer, ready, match return and kick. [Database](DATABASE-OPTIMIZATION-REPORT.md), [security](SECURITY-REPORT.md) and [capacity](HOSTING-AND-QUOTA-REPORT.md) describe limits.

## Still required

Verify two real accounts, SMTP inboxes, Google cancellation and returning sessions, cross-device saves, social authorization and live SQL, physical iPhone and Android play, installation and audio, friends over Wi-Fi and cellular, latency, sustained usage and rollback rehearsal. Obtain explicit approval before any public replacement. No APK, native port, monetization or change to the old URL is included.
