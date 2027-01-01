Archived results. See [V1.5 verification and benchmarks](V15-VERIFICATION.md) for the current build.

# V1.4 verification

## Combat and movement

- The [production build](verification/v14/build.txt) passed TypeScript, Vite and backend bundling. Vite reports large Three.js and Rapier chunks.
- [26 automated tests](verification/v14/test.txt) passed. Coverage includes collision, movement at six simulated display rates, aim visibility, hit regions, ammo, shields, flight exhaustion, held-input lockout and a live server rematch. The cooldown check set the test pilot near empty on the fixture server, then submitted flight commands with invalid client claims about fuel and cooldown. Both peers observed the enforced lockout.
- In the [8 m balance test](verification/v14/tracking.txt), a 0.01 radian sweep gave median elimination times of 0.70 s for Kasavu and 0.80 s for Auto-Spark across 40 trials each. A wider 0.048 radian sweep gave 1.40 and 1.57 s. This is scripted play against a stationary target.
- Bots previously launched too readily after respawning, when chasing high targets and when making small strafing movements. The [seeded sample](verification/v14/bots.txt) ran seven bots for 120 simulated seconds at each difficulty. Of alive moving ticks above 0.22 m/s with a visible enemy in the bot's latest decision, 83.6% were grounded on Easy, 82.4% on Normal and 82.9% on Hard. The earlier sample gave 67.1%, 64.2% and 57.1%. Results depend on encounters.
- [All four heroes](verification/v14/inspect.txt) passed crouch foot-height, shoulder switch, jet attachment, shooting while flying and landing checks. The stance uses procedural knee bends and lowered damage regions. The world collision capsule retains standing clearance. The creator reuses the four original rigs. The [mixed outfit](verification/v14/creator.png) passed [randomize, reset, save, reload and battle](verification/v14/creator.txt). Some combinations of layered clothing, facial hair or footwear may intersect. No exhaustive wardrobe sweep was performed.

## Player and operator checks

- [Keyboard and touch](verification/v14/access.txt) passed the five lessons, remapping, simultaneous movement, aim, thrust, drag fire, release, cancellation, editor and no automatic fire. The layout matrix covered three presets, four landscape viewports and three scales. [Touch practice](verification/v14/match.txt) completed the full 75 seconds. [Trackpad and standings](verification/v14/board.txt) used simulated pointer input and arranged score changes. [Scope, chat and shield](verification/v14/casual.txt) and [offline cache reload](verification/v14/pwa.txt) passed.
- [Network checks](verification/v14/matches.txt) used two Chrome clients and a separate Colyseus client suite on loopback. They exercised cosmetic replication, aiming, flight, chat, reconnect, host migration, matchmaking, 4v4 and seat limits. Internet latency, packet loss and sustained public load were not tested.
- [Developer checks](verification/v14/developer.txt) used an ephemeral password, loopback service and temporary log. They verified origin and CSRF rejection, HTTP-only cookie, invalid tuning rejection, valid tuning, maintenance switching, isolated debug controls, logout, throttling and audit events. Session expiry over 30 minutes, TLS proxy use, recording output and all moderation actions were not individually exercised.
- [LAN smoke test](verification/v14/lan.txt) used Chrome mobile emulation, including orientation, four concurrent touches and the chat wheel. Actual iPhone Safari, Android, thermal performance, physical trackpads and subjective audio quality remain untested. The browser ran muted. It reported 32 synthesized footstep variants and 39 other sound buffers. No music analysis was performed. [Asset comparison](verification/v14/assets.txt) found all 89 prior public assets unchanged.

## Performance

An 844 × 390 Chrome touch profile ran Medium graphics with five bots for six seconds. Browser animation callbacks averaged [60.10 Hz before](verification/v14/before.txt) and [60.01 Hz after](verification/v14/after.txt). The 95th percentile callback interval was 17.9 ms and 17.7 ms respectively. The new renderer reported 60 FPS at its normal limit and [30 FPS at the low limit](verification/v14/low.txt). The simulation advanced 180–181 ticks. The short samples show no measurable overall speedup. The callback rate is distinct from rendered FPS. Existing batched map geometry was retained.

---


# V1.3 verification

[Production build](verification/v13/build.txt) · [Simulation and Colyseus](verification/v13/unit.txt) · [Browser walkthrough](verification/v13/access.txt) · [Touch match](verification/v13/touch-match.txt) · [Standings](verification/v13/board.txt)

## Checks performed

- TypeScript, Vite and server bundling passed. Vite warns about the size of the Three.js and Rapier chunks. No deployment or native conversion was run.
- All 24 automated tests passed. The Colyseus test used two real client connections to an isolated loopback fixture and closed it afterward. It verified shared pickups, hits, score, death, respawn, scoped fire and a rematch. No public network or hosted room was used.
- [Combat samples](verification/v13/tracking.txt) at 8 m with a stationary opponent and a narrow 0.01 radian sweep gave medians of 1.07 seconds for Kasavu and 1.20 for Auto-Spark across 40 trials each. Increasing the sweep to 0.048 radians reduced accuracy and raised the medians to 1.87 and 2.40 seconds. These are scripted results.
- Chrome read the production files through Playwright request interception. Keyboard input completed the five stages including a [roof landing](verification/v13/roof.png), [two distinct confirmed hits](verification/v13/damage.png), sniper reload and scope, health, ammo and fuel collection, quick chat and the [respawn countdown](verification/v13/ranks.png). The short regression suite advances the end of practice. A separate simulated touch run played the full 75 seconds with two Easy bots.
- [Two-thumb controls](verification/v13/simple.png) passed simultaneous movement, flight, aiming, firing, cancellation, tap flight, assisted fire with and without a target, layout saving and restart/skip. [Advanced controls](verification/v13/advanced.txt) passed four concurrent inputs and wheel tests. No overlap was detected in 36 preset, viewport and scale combinations. Users can still deliberately overlap controls in the editor.
- [Hero tests](verification/v13/heroes.txt) passed for all four characters. [Desktop tests](verification/v13/aim.txt) covered mouse and C aiming, shield, scope and wheel. The trackpad preset was exercised with simulated pointer events. The offline standings test arranged score changes during a death to verify leader changes, personal best, rank gap, countdown dismissal and restored movement.
- [Asset preservation](verification/v13/preservation.txt) verified 88 public files against the V1.2 ZIP. The only added public file is the supplied controls atlas. Audio events ran in a muted browser. No listening test or transcription was performed.

## Issues addressed

The saved input, lesson, hit-region and feedback modules lacked the game-loop connections and styles needed for a playable flow. The touch regression exposed a keyframe collision that let a tap outside chat reach the canvas during the opening animation. Separate animation names fixed it. Training now isolates the lesson pickups, preserves fuel pickup eligibility for slower players and restores the map afterward. Automatic weapon interaction is independent of the manual supply preference.

## Limits

No physical iPhone, physical trackpad, Safari, wide-area latency, PWA upgrade or public deployment test was performed for this release. The network check used Colyseus clients and the browser checks used local gameplay. Prior V1.2 measurements below are historical.

---

# V1.2 · Casual gameplay, aiming and HUD

## Findings and fixes

The previous rifle dealt 19 HP per shot, enough for a six-hit elimination in under a second. Eight shotgun pellets could total 120 HP. Bots also held the trigger after acquisition. Inspection and simulation did not reveal a headshot multiplier, repeated projectile impacts or inconsistent damage between clients. In-flight projectiles could outlive a defeated attacker.

- Damage now uses one combined event per shotgun victim. Defeated attackers cannot inflict further damage. Health stays capped at 100. Respawn takes 3 seconds, with 2.5 seconds of protection until an attack. Spawns penalize short distances and visible enemy sightlines.
- Recovery adds 5 HP per second after six undamaged seconds. Offline players and private hosts can disable it. A health kit immediately restores up to 50.
- New offline profiles default to Easy. Existing preferences survive. Bots fire in bursts, recheck cover and limit attacks on recent spawns. In a stationary ten-second command sample, Easy, Normal and Hard held fire for 23%, 58% and 82% of the interval.
- Hold **C** or right mouse on desktop. Mobile retains tap-to-toggle AIM. Camera and shot calculations share the shoulder offset. Aim assistance only adjusts view input near visible opponents. The server still resolves shots, cover, health and scores.
- Live HUD values, icon masks, damage feedback and a three-page radial wheel replace the prior controls. Fixed a touch event that dismissed the wheel immediately after opening. Low graphics uses dimming without blur.

## Combat measurements

From the first trigger to elimination against an unshielded 100 HP stationary target at close range, holding fire or melee, including projectile travel.

| Weapon | Hits or volleys | Seconds |
|---|---:|---:|
| Kasavu | 20 | 3.17 |
| Auto-Spark | 34 | 3.30 |
| Air-Burst | 5 | 3.20 |
| Thenga | 4 | 3.53 |
| Paddy-Field | 3 | 3.00 |
| Urumi | 6 | 3.00 |
| Chenda | 5 | 3.07 |

Elaneer is defensive. Shield absorption passed separately. The [8 m tracking sample](verification/tracking.txt) used a scripted horizontal aim sweep with normal spread and no assistance, 40 seeded trials per setting. The middle sweep produced an Auto-Spark median of 5.52 seconds with 40 starting rounds and 4.10 seconds with 50. The release uses 50. Across three sweeps, starting weapon medians ranged from 3.17 to 4.85 seconds. Individual trials reached 7.17 seconds with missed shots and reloads. These are controlled measurements. Human match averages remain unknown.

## Verification

| Check | Result |
|---|---|
| [Production build](verification/build.txt) | TypeScript, Vite and server bundling passed. Vite flagged large graphics and physics bundles. |
| [Automated tests](verification/unit.txt) | 20 passed. Includes a five-minute accelerated bot round, all weapons, aim limits and occlusion, recovery, respawn, traversal, muzzle obstruction and identical fixed-step motion at simulated 20, 30, 60, 90, 120 and 144 FPS. |
| Two-client authority fixture | Both saw one contested pickup, five rifle hits on a 25 HP player, one elimination, respawn, the same scoped input and a single 42 HP sniper hit. Rematch passed. |
| [Network](verification/network.txt) | Public and private rooms, reconnect, host migration, validation, chat cooldown, eight clients in 4v4 and refusal of a ninth passed. |
| [Chrome](verification/browser.txt) | Offline battle, cached offline reload, private room with two independent sessions, host recovery setting, replicated C aim and release, movement, jet, firing, chat and continuing clock passed. Short gameplay samples at 1280 × 760 reported 39 and 60 FPS. |
| [Aim and chat](verification/casual.txt) | 61°, 45° and 25° field of view, both C and right mouse release orders, C scoped firing, shield and melee exclusions, low health, Q hold, 7 px blur, active voice channel, Escape and pointer lock passed. Offline QA assigned test gear and health. |
| [Characters](verification/heroes.txt) | Kunjumon, Ammini Amma, Driver Babu and Shibu each ran the movement, jump, jet, fire, landing, reload and swap sequence. Verified attached weapon, flight pose, two nozzles, shooting layer, ammunition and fuel. |
| Touch emulation | AIM with simultaneous joystick, swipe, fire and jet, cancellation, ignored C, swap, chat tap, drag and outside dismissal passed. No overlap among visible action controls at four landscape sizes and three control scales with maximum inset. |
| Preservation | All 87 public files from V1.1 matched byte for byte. The supplied controls sheet is the only new public asset. |

Chrome ran muted. Audio checks used playback state and existing filename mappings. Three ambiguous dialogue files remain unmapped and partial filenames yield abbreviated subtitles. No audio transcription or listening review. Physical phones, Safari, WAN latency, sustained frame rates and public deployment remain untested.

[Match](verification/match.png) · [Touch](verification/touch.png) · [Focus](verification/focus.png) · [Scope](verification/scope.png) · [Chat](verification/chat.png)
