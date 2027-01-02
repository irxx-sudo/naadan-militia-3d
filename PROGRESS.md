# V1.6.1 staging checkpoint

- Backed up the supplied source and V1.4 history. Created staging/v1.6.1 and left the production branch and service intact.
- Hardened deployment and persistence, corrected the HUD editor and verified both builds, 29 tests, the handset layouts and local database behavior.
- Connected GitHub to Pages with staging as its sole deployment branch. Deployed a separate Render Free server and verified exact origin handling, WSS, private rooms and an eight-client test.
- Reproduced the Pages offline navigation error and verified a canonical document cache fix against the real site. Chrome now reloads and starts an offline bot match.
- Connected staging Supabase and verified eight protected tables and restricted role access. Hosted signup-link verification, recovery, password login and refresh passed using temporary identities. Mailbox delivery remains open.
- Three authenticated WSS clients tested a private invitation, squad queue, disconnect, reconnect and a full match. Confirmed history, server-awarded XP, rankings and blocking. Removed the disposable identities.
- Render runs b3e80e6. Pages advanced to 09bc70c for client-only changes. The build, 29 automated tests and two local browser contexts passed. Reduced mailbox polling, removed database presence writes, guarded recovery, removed unused player summaries and added account cold-start checks.
- Reproduced a 17/18 download stall. Added a bounded map retry and preserved Retry after a second failure. Tested both failure paths, simultaneous touch, chat, the hosted browser message flow and loading a custom hero into a fresh profile.
- Chrome installed, launched and removed a disposable PWA. Offline bots passed after 97 cached entries. Dedicated display mode remains unconfirmed.
- Fixed the Firefox spatial listener exception. WebKit, Firefox and Chrome passed the new production browser test. The latest hosted iPhone simulation passed after a long first download. The read-only follow-up database check verified all eight RLS policies.
- Created Google Cloud project naadan-militia-3d-staging without billing. The External testing audience has one owner tester. Configured the web origin and exact Supabase callback. Transferred credentials directly into Supabase, verified the provider is enabled, and enabled the team-google-email staging build.
- Verified Google sign-in on 6c21ce4. A recent Google identity linked to the same email account. Chrome returned to the existing lobby and restored XP after reload. The first team-google-email build failed until the build validator accepted the mode.
- On 964747b fixed misleading expired-link text after OAuth denial. Local query and fragment tests, recovery, two-browser social and match tests and production build passed. Staging deploy 2891f1ae-e8bd-4c85-9a97-be757f54437e succeeded. Verified the cancellation message on a fresh visit and after applying the update prompt, with the signed-in lobby restored.
- Resume with team inbox verification, cross-device sign-in, target network and physical-device checks. See [current results](STAGING-VERIFICATION.md) and [release gates](DEPLOYMENT.md). No public promotion approved.

## Earlier milestones

# Naadan Militia 3D V1
- Audited the 18 GLBs, both original music files, 21 Malayalam recordings and three supplied branding images. Mapped 18 filename events, retaining three ambiguous recordings without assigning them. No audio transcription.
- Integrated original meshes, collision geometry and navigation for the shared simulation.
- Implemented the V1 frontend, shared Rapier simulation, bot navigation, pickups, gear, animation, positional effects, menus, profile, desktop and touch controls, service worker, Colyseus server and private/public matchmaking.
- Resumed from the browser exit timeout. Kept online games live during focus changes, fixed rematch input sequencing, queued single-tick controls, corrected match clock drift, added offline audio range support and a combined local launch command.
- The initial eight test cases passed, including a full accelerated match and a two-client authority test.
- Corrected initial online HUD state after reproducing the two-browser pause failure. Verified HUD visibility and exits on both clients.
- TypeScript and production builds, eight automated tests, network checks including 4v4, Chrome, touch emulation and offline reload passed. See TEST_RESULTS.md.
- Packaged frontend and backend builds, source, manifests, runtime media, notices and setup instructions. Public deployment and physical-device testing remain unperformed.

## V1.1 Gameplay & Interface Update

- Created a pre-update ZIP checkpoint. Kept the V1 archive and all 85 original public files unchanged.
- Reproduced flat-floor speed loss, incorrect wall velocity, abrupt thrust reversal, empty-tank restart and pointer-lock pause issues. Added regression coverage.
- Updated shared physics, aiming, animation layers, nozzle effects, audio handling, input cleanup, prediction and buffered remote playback.
- Added the supplied menu backdrop and combat atlas, live hero and equipment views, refreshed HUD, touch layout and three-page Malayalam wheel.
- Production builds, 16 automated tests, Colyseus network tests, browser and hero suites passed. See TEST_RESULTS.md and verification/.

## V1.2 Casual gameplay, aiming and HUD

- Continued V1.1 and compared its 87 public files byte for byte. Added the supplied control sheet.
- Balanced combat, recovery and bots. Tuned the Auto-Spark magazine using seeded 8 m simulations. Added optional aim support, focused aiming, sniper scope and a desktop C binding alongside right mouse.
- Integrated the live HUD, touch controls, voice wheel, notifications and damage feedback. Kept the existing menu, Colyseus rooms and media.
- Built both production targets. All 20 automated tests and the network, Chrome, touch, aim and four-hero suites passed. See TEST_RESULTS.md and verification/ for measurements and remaining limits.

## V1.3 Combat and accessibility

- Resume audit. V1.2 logs cover the previous release. Found saved V1.3 combat rules, pose samples, audio, input, layout, training and renderer work. Main-loop integration and access.css still pending. Preserve the existing GLBs and sound files.
- Simulation milestone. All 22 tests passed including the self-closing Colyseus authority fixture, jet lockout and four rigs. Corrected a test ray that struck a raised arm before reaching the torso. The test now checks each region from multiple external directions.
- Feedback milestone. Connected confirmed hit and healing events, target HP, live rank tables, local records and five-second death view. Connected lesson transitions and input settings. TypeScript passed. Production browser verification pending.
- Touch milestone. Chrome emulation at 844 × 390 passed concurrent move, double-tap flight, aim, fire, touch cancellation, restart/skip/end and drag/save. Keyboard test initially sent a single fine turn (0.023 rad) below the tutorial threshold. Retesting with two key presses.
- Tutorial and keyboard milestone. Production Chrome passed all five lessons via keyboard including rooftop landing, visible damage and HP, sniper reload and scope, three pickups, Malayalam wheel and countdown. Practice loaded two bots and returned through the accelerated match end. Saved onboarding, remapped fire and pause/resume passed.
- Advanced controls milestone. Fixed the chat wheel missing outside taps during its opening animation by isolating damage keyframes. Advanced multitouch, wheel selection and cancellation, weapon switching and 12 size checks passed. Desktop scope, shield, melee, voice wheel and rematch checks passed.
- Accessibility milestone. Simple flight toggle and assisted fire passed with and without a valid target. Simple and four-finger layouts passed 24 further checks at four landscape sizes with three control scales.
- Production milestone. Vite, TypeScript and server bundle succeeded. All 24 automated tests passed, including two Colyseus clients, manual supply collection, hit capping and ranking. Accurate 8 m median times were 1.07 seconds for Kasavu and 1.20 for Auto-Spark. Slow tutorial learners can still collect fuel, and unrelated drops stay disabled during lessons.
- Gameplay milestone. A full 75-second, two-bot practice round finished using only simulated touches, including sustained flight, tank depletion, landing, recharge and scoring. All four hero checks passed. Compared all 88 existing public files with V1.2 byte for byte. The supplied controls atlas is the only addition.
- Release checkpoint. Browser trackpad preset and arranged live leaderboard changes passed, including personal best, rank gap and movement restoration. Controls and test notes updated. Package with python3 tools/release.py. V1.3 evidence is in verification/v13. No hosting, native conversion or physical iPhone test performed.

## V1.4 gameplay upgrade
- Phase 1. Captured the V1.3 mobile Chrome baseline. Replaced right stick and delayed fire with drag-to-fire. Added outer hold, remapped keys, sprint, low stance, shoulder and look controls. Verification follows integration.

- Phase 2. Applied the arcade weapon values, fractional fixed-tick fire timing, shotgun cap and nearest-visible assist. Removed target-driven automatic fire and player-facing assist tuning.

- Phase 3. Shared four-second fuel budget, eight-second depletion lockout, deliberate release and movement states. Bots seek cover and last sightings, patrol connected points and reserve jet bursts for traversal or escape.

- Phase 4. Added 32 locally synthesized surface variants, stride cadence, contact and jet landing cues, occlusion checks, directional attenuation and a separate steps bus. Existing music and dialogue files unchanged.

- Phase 5. Added the live creator, wardrobe, animation previews, local save and validated cosmetic indices for multiplayer. Mesh parts reuse the four rigs and texture atlas. Verify mixed clothing seams visually.

- Phase 6. Added loopback developer authentication, bounded tuning, room controls, audit trail and isolated browser lab. Disabled until ADMIN_PASSWORD_HASH is set. Authentication and lab integration tests pending.

- Phase 7. Real private-room Chrome clients and the eight-session network suite passed. Six-player Chrome mobile emulation before/after measured 60.10/60.08 callbacks per second, 17.9/18.3 ms p95, 180 simulation ticks per six seconds. No measurable throughput improvement. See verification/v14.

- Phase 8. Updated movement, firing, scope, flight, recharge and directional footstep lessons. Corrected advanced button overlap, developer lab focus loss, exaggerated bot flight, the desktop aim shortcut on touch and the frame pacing calculation. Added leg IK for crouch. All four rigs passed the foot-height and weapon checks.
- Final regression. 26/26 tests passed. Two browsers saw the custom jetpack, ADS and combat. Eight Colyseus clients played 4v4 and a ninth was declined. The developer test covered login, bounds, balance changes, maintenance, sandbox, logout and lockout. All 36 touch layouts, the five keyboard lessons, 75-second touch practice and offline cache reload passed. The final short performance run measured 60 and 30 rendered FPS at the respective limits in Chrome. No physical iPhone or Android test yet.
- Production client and server built. All 89 prior public files matched V1.3. The local phone server was still running V1.3, so it was restarted on the same private address with V1.4 and the admin route disabled. Chrome mobile emulation passed on that address. See [test details](TEST_RESULTS.md) and [configuration](README.md). No public deployment or new trailer work.

## V1.5 local milestone 1
Progressive entry, WebP variants, graphics budgets, camera states, desktop dual bindings and touch updates. Initial type/build passed. Revised the lateral ADS offset after two hit validation regressions. Restoring the shared aiming ray passed 26/26 tests. No deployment.

## V1.5 local milestone 2
Private PostgreSQL schema, Supabase authentication routes, friends, chat, account saves, one-use join tickets and match results. PGlite integration passed after excluding self from recent players. Account setup remains opt-in. No live OAuth, email or production service tests.

## V1.5 local milestone 3
Integrated hero collection, squad preview and room management. Two independent Chrome sessions using test auth responses, PGlite and the actual Colyseus server passed migration, friend acceptance, private and squad chats, invite-only join, appearance changes, leadership and match start. Guest browser, mobile controls, tutorial, creator, casual and all four rig checks passed. Updated keyboard-only tests to opt in to arrow look and verify H conflict before remapping. Public service unchanged.

## V1.5 local milestone 4
Production build, 27 tests, cached PWA reload with no network and keyboard combat checks passed. Captured a one-minute local Low run. The next pass checks the reduced perimeter mesh and records post-GC renderer counters.

## V1.5 local milestone 5
Final production build and 28/28 automated checks passed, including opt-in party search, cancellation and team return. Production Chrome room and queue tests passed. The two-identity local account harness used intercepted auth, PGlite and the Colyseus service. Low recorded 30 FPS in 30 samples over a minute on desktop Chrome. See [verification and limitations](V15-VERIFICATION.md), [changes](CHANGELOG-V15.md) and [setup](DEPLOYMENT.md). Guest build runs locally without credentials. Next steps are hosted provider verification, PWA upgrade and physical-device tests. No deployment.
