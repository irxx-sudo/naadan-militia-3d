# NAADAN MILITIA 3D V1.5 — Combat & Social

Kappa Interactive · Local release candidate · [Setup](DEPLOYMENT.md) · [Evidence and open checks](V15-VERIFICATION.md)

## Loading and graphics

- The branded entry screen accepts a hero choice, guest play, offline battle and training before downloading the 3D game. Authentication code loads when configured. The full lobby still needs physics and the 18 models. File progress and retry are visible during that step.
- Four WebP production variants reduce the combined size of the corresponding artwork from roughly 9 MB to 1.27 MB. Source PNGs, models, animation clips and audio are retained. Static build files get precompressed variants. The V1.5 service worker keeps API responses out of the game cache.
- Low, Balanced and High target 30, 45 and 60 FPS. Auto adjusts rendering under sustained load. Manual settings cover render scale, FPS, textures, shadows, particles and scenery. Menus use a lower frame cap and hidden pages suspend rendering.
- Distant characters update less often. Low reduces perimeter foliage while retaining the terrain. Close foliage fades near the camera. The village keeps its shop signs and bananas, with wind, clotheslines, tea-shop steam and canal motion controlled by the graphics budget.

## Combat and controls

- Walking, sprint, flight, shoulder aim, weapon zoom, sniper scope and free look use distinct camera behavior. The closer aiming camera preserves the shared firing ray. Obstructing jetpacks fade.
- Weapon feedback includes muzzle flash, recoil, bounded tracers, hit reactions and elimination particles. Bots use visibility checks and spend less time stuck in flight. Fixed 30 Hz simulation and server hit validation remain shared across game modes.
- Desktop adds primary and alternate shortcuts, conflict checks and reset. F, J and left click share one fire action. K holds aim. Arrow look is optional in keyboard-only mode. See the [controls table](README.md#controls).
- Touch controls show fuel at the stick, with clearer targets, combined movement and flight or separate advanced controls. Aim assistance and motion controls are optional. Firing requires player input.
- Solo HUD separates personal eliminations, lead score and place. Team HUD shows team totals. Practice includes movement, flight, supplies, firing, reloading, scope, radio and respawn. Hero and social actions have guidance rather than simulated account interactions. The practice round can be skipped or replayed.

## Heroes, accounts and friends

- Heroes combines the four original characters, saved outfits and creator. Equip a preset directly or open the editor to rotate, randomize, reset, save, edit, equip or delete custom looks. Up to 24 styles are supported with migration from the previous local save.
- Guest and offline play work without a provider. Optional Supabase sign-in adds Google, email, verification and recovery, profile onboarding, avatar, hero, guest import, privacy and account deletion. The server verifies identity before issuing single-use match tickets.
- Signed-in profiles use PostgreSQL for saved looks, preferences, friends, reports, match history and ranks. The account save loads at login and writes after edits. Concurrent edits use the last write. Keybindings and touch layout stay on the device. Guest progress remains separate from server-earned online rankings.
- Search by name or ID, view recent players, manage requests, invite friends, mute, block or report. Account menus refresh presence and inboxes about every six seconds while visible. Private friend messages support Malayalam, English and emoji with unread counts, 25-message pages and 30-day retention. Squad text travels through Colyseus and expires with the room. There is no global chat.

## Multiplayer and operations

- Up to four animated lobby characters show synchronized looks, names, ranks and readiness. The leader can manage entry, transfer leadership, remove members and start a match. Guests retain ordinary code rooms. Account leaders can restrict entry to invited accounts.
- Ready parties can explicitly open a room to quick-match challengers, cancel the search, play together and return to their lobby. Opening search shares the code. See [match rules](DEPLOYMENT.md#match-and-data-boundaries).
- The combined Node service serves the frontend, account routes and Colyseus. The developer console remains disabled without private configuration. The archive includes both database migrations and the provider guide. No hosted service was changed.
