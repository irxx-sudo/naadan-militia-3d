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

## Public beta preparation (28 Dec 2026)
- Baseline: type check and 26/26 tests passed before changes.
- Fixed: phones default to 30 FPS (older saves migrated once); menus render at 30; lower mobile Auto resolution and GPU power preference; touchscreen laptops keep desktop aim keys; arena shadows rebake after changing graphics in a menu.
- Deployment: same-origin wss, compression, room limit, render.yaml, DEPLOYMENT.md.
- Passed after changes: build, 26/26 tests, frame defaults, two separate browsers in one room (production mode), 8-client network suite, developer, creator. Bot movement passed before changes (bot code unchanged).
- Not passed: tests/rooms.mjs (the sandbox ran out of memory: a tab reached about 1.5 GB; cause unknown) and tests/access.mjs (timeouts under software rendering). Re-run both on a real computer.
- Not done: physical phone, Safari, physical trackpad, device heating, public deployment, GitHub push.

## Mobile Visual, Controls, Crosshair & Efficiency Upgrade (28 Dec 2026)
- Phase 1 (Graphics): Added `client/env.ts` with infinite skybox shader (`pos.xyww`, golden-hour Kerala sky, sun halo, lightweight clouds), misty Western Ghats distant mountain ridges, procedural Kerala backwater emerald-teal ripple water shader (analytic ripples, bank depth blend, foam edge, sun glint), procedural PMREM environment map for metallic weapons/brass jetpacks/enamel, grounded vertex-swaying palm canopy (replacing whole-grove origin rotation), GPU-instanced grass tufts on green paddy/verge triangles (1 draw call, off on Battery Saver), soft radial contact shadow texture, ACESFilmic tone mapping, and fixed mobile diagonal shadow acne (`bias: -0.00045`, `normalBias: 0.14`, tight ±66m shadow frustum, `PCFShadowMap`). Added layered thruster glow sprites and pooled muzzle flash `PointLight`.
- Phase 2 (Crosshair): Replaced 4 blurry CSS bars with native-resolution inline SVG `#reticle` (4 thin white lines, small center dot, subtle black outline, transparent background), dynamic spread responding to movement speed, sprint, flight, crouch, ADS, and firing bloom, crisp SVG `#hit` red hit marker (gold/crimson on headshots), upgraded SVG mil-dot `#scope`, and weapon-specific ADS reticles (Auto-Spark chevron, Air-Burst arc brackets, Thenga mortar stadia, Paddy-Field scope, Chenda sonic ring).
- Phase 3 (Mobile controls): Replaced thick golden borders and opaque star fire button with PUBG Mobile-style translucent smoked-glass controls and minimal inline white SVG icons (twin-bullet Fire icon distinct from aiming reticle, clean ADS/Reload/Knife/Chat/Jump/Jet/Shoulder/Crouch/Orbit/Take/Swap/Pause icons, translucent joystick with 4-way chevrons and dynamic cyan/amber/red fuel ring, `0.36s` firmer deliberate jet-arming hold to prevent accidental flight, `.firing` visual state, safe-area insets, hidden on desktop). Preserved all existing IDs, layout drag/size/opacity/hide customization, left-handed mirror, and Simple/Advanced/Custom modes.
- Phase 4 (Camera): Preserved exact `shared/aim.ts` center-ray geometry for multiplayer/test parity while pulling ADS boom smoothly to `2.65m` (`3.55m` flying, `3.28m` hip) with instant collision snap-in and smooth pull-out to reduce jetpack obstruction and prevent wall clipping/jitter.
- Phase 5 (Performance & heating): Added `Battery Saver` / `Balanced` / `High` / `Auto` labels (backward-compatible with saved prefs), `30 / 45 / 60 FPS` caps, Auto adaptive DPR + quality tier hysteresis cooldown, background tab render pause (`document.hidden`), idle main menu throttling (20 FPS idle / 30 FPS dragging), zero per-frame allocations in `Actor.carry`, distance/frustum LOD for bot IK/tracing, runtime `anisotropy` updates, `bumpMap` restricted to High tier, and QA `renderStats()` telemetry. No claim of direct device temperature sensor access.
- Verification: `npm run build` passed (`tsc` + Vite + server esbuild + SW); `npm test` 26/26 passed (including Colyseus authority, aim support, sight/muzzle convergence, camera clearance); `tests/mobile.mjs` passed (portrait, landscape, multitouch move+jet+fire+swipe, Malayalam chat wheel, 12 responsive overlap checks); `tests/creator.mjs` passed; `tests/smoke.mjs` run; before/after screenshots inspected across iPhone landscape (`844×390`), canal water, Android landscape (`915×412`), and desktop (`1440×900`).
- Untested / hardware limits: physical iPhone/Android thermals and frame pacing (automated timings ran under SwiftShader software WebGL), physical Safari touch/safe-area notch, full public deployment.
