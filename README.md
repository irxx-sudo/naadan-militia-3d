# Naadan Militia 3D · V1.6.1 · Staging with guest and tester accounts

[Play staging](https://naadan-militia-3d.pages.dev/) · [Verified results and outstanding tests](STAGING-VERIFICATION.md) · [Release gates](DEPLOYMENT.md)

Kappa Interactive · [Changes](CHANGELOG-V161.md) · [Cloudflare Pages](CLOUDFLARE-DEPLOYMENT.md) · [Render Backend](RENDER-DEPLOYMENT.md) · [Supabase](SUPABASE-SETUP.md) · [Google OAuth](GOOGLE-OAUTH-SETUP.md) · [Quotas](HOSTING-AND-QUOTA-REPORT.md) · [DB Optimization](DATABASE-OPTIMIZATION-REPORT.md) · [Security](SECURITY-REPORT.md) · [Multiplayer](MULTIPLAYER-VERIFICATION.md) · [Graphics](GRAPHICS-VERIFICATION.md)

A third-person arcade arena in Naadan Junction. The release includes the browser game, an authoritative Node and Colyseus server, and source code. Use Node.js 24.18.0 and npm. Run commands in this folder, next to package.json.

## Play the packaged build

~~~sh
npm ci --omit=dev
npm run play
~~~

Open [localhost on port 2567](http://localhost:2567/). The same process serves the production frontend, matchmaking and WebSockets. Leave the terminal running and use Ctrl+C to stop it. Opening index.html directly bypasses the server and will not work.

- Choose **Offline battle** for up to seven bots, three difficulty settings (Easy for new profiles) and optional team play. Pick up health, ammo, shields and fuel by passing through them. Use E or Take to put a weapon in slot 2.
- Choose **Create room** to host or **Join room** to enter a six-character code. The Team Deathmatch card opens a private team room through Play. Use the host's mode button to switch between individual and team scoring. Set the maximum seats and toggle bot filling. Guests press Ready before the host presses Start. With team mode and bot filling, a group that fits on one side stays together. Other teams alternate seats. Bots carry a BOT prefix.
- **Quick match** can place you against a waiting party. An ordinary public match begins with two human players after a short countdown. Up to eight can join. Highest elimination count wins. Team matches disable friendly fire.
- Guests can click the profile to set a name. Personal XP and guest statistics stay in this browser. Configured accounts also save to the server and have separate online rankings. Audio begins after an interaction.
- Each round lasts five minutes. Land to replenish fuel. If the tank runs dry, release thrust before using it again. Spawn protection lasts 2.5 seconds or until the first attack. Respawns take five seconds. After six seconds without attacking or taking damage, health recovers at 5 HP per second up to 100. Health kits restore up to 50 immediately. Recovery can be switched off in Offline battle or by the host in a private lobby. An online match continues behind a player's pause menu.

## Play with friends

For a LAN match, everyone opens the host computer's LAN address on port 2567 in a browser on the same trusted network. Use the host's address on phones too. Localhost on a phone means the phone itself. Allow the Node process through the local firewall if needed. Private codes work on one shared backend. A room code alone cannot connect two different servers. For separate networks, follow [DEPLOYMENT.md](DEPLOYMENT.md) and share the deployed HTTPS link.

To play against other players with your party, ready up in a joinable room, then have the host choose **Open room to quick match**. This shares your room code in the public search. Use an invite-only room to keep accounts restricted. See [match rules](DEPLOYMENT.md#match-and-data-boundaries).

## Learn to play

Choose **Start tutorial** on first launch or **Settings → Replay tutorial** from the menu. Move and turn at the first ring, land on the roof, shoot the practice target, reload and scope the sniper, collect all three supplies, then send a Malayalam call. The coach demonstrates elimination and respawn. Restart or skip a step with the buttons or through Pause. The optional 75-second practice round has two Easy bots and leaves career stats unchanged.

The tank lasts four seconds at full thrust. When empty, steer as you descend and keep moving or firing. Land to refill. Release thrust and wait for the eight-second countdown before starting a fresh gesture. Continuing to hold will not launch you again. The server controls fuel, cooldown, hit detection, ammo and results.

Use headphones for the right-to-left footstep demonstration in Radio check. Each of the eight terrain types has four procedural footfall variations. The moving character’s speed and stance drive the cadence. Buildings attenuate nearby one-shot sounds. Menu music, gameplay music, combat, environment, dialogue, interface and footsteps have separate sliders under Settings.

White numbers show confirmed damage, gold marks headshots and green shows healing. Each shotgun blast groups its pellet hits per victim. A shield absorbs half of frontal damage while its charge lasts. The live board sorts by eliminations and then fewer deaths. Equal leaders tie at the end of a solo match. In team play the team total determines victory.

## Controls

| Action | Desktop | Landscape touch |
|---|---|---|
| Move and look | WASD, mouse after clicking the view, or arrows in Keyboard only | Drag Move to move, swipe the view to look |
| Fire | F, J or left mouse | Tap or hold Fire and drag to aim |
| Focus or sniper scope | Right Shift toggles, K, Z or right mouse holds | Tap AIM to toggle |
| Jump and jet | B jumps, Space flies | Optional Jump, push past the top edge of Move for 0.3 seconds to fly |
| Reload and switch | L or R, I swaps, 8 / 9 or 1 / 2 | ↻ and ⇄ |
| Take equipment | U or E | Take |
| Sprint and crouch | Left Shift and C | Full drag and optional Low |
| Switch shoulders | V | ⇄ above the knife |
| Free look | Hold N or G and move the mouse | Drag the optional Look button |
| Melee | H or X | Cut |
| Block with collected shield | Hold O, K, Z or right mouse without firing | Toggle AIM without firing |
| Malayalam quick chat | M or Q then arrows and Enter, or hold M and point | Tap Chat and choose, or hold and drag |
| Score and pause | Tab and Esc | Timer and Ⅱ |

Choose Mouse, Trackpad or Keyboard only in **Settings**. Tab and Shift+Tab move between menu controls. Enter activates a button and Escape backs out. Select **Keyboard controls** to rebind an action. Trackpad mode uses the first click to capture the pointer. Keyboard only disables mouse capture and shooting.

On **Simple**, use a light drag to walk and a longer drag to run. Only pushing past the top edge of the joystick and holding arms the jetpack. Steer with the same thumb. Release the stick or return it to centre to descend. Swipe the open part of the screen to look around. Fire also accepts drag input. Gentle aim assistance slows the cursor near visible opponents and applies small corrections. Moving away takes priority. Shooting always needs input.

The **Advanced** and **Custom** layouts put Fire on the left for three- and four-finger play. Advanced also supports combined flight. Under **Settings → Customize controls**, drag controls, change size and opacity, and enable optional buttons by clearing Hide. Save each layout separately. If an older saved layout feels crowded, use Reset in the editor. Settings include handedness, independent look sensitivities, dead zone, joystick response, focused sensitivity, camera shake and key bindings.

**Heroes → Create your hero** starts with your chosen preset. Choose a face, clothing, accessories and jetpack. Drag to rotate, use Zoom and Preview to inspect movement, then Save hero or Save & equip. Randomize tries a combination. Reset clears the outfit. Changing presets leaves the saved custom cards available. Edit or delete a saved card in Heroes. Other clients receive a validated list of choices. The underlying hero rig determines hit detection. Outfits have no balance stats.

The Arsenal displays all eight items. The Paddy-Field Sniper provides about 2.65× magnification. Aim without firing to use a collected shield. In team matches only teammates hear quick chat. More opens additional calls. Blue and red show team totals or your eliminations and the highest elimination count in free-for-all.

Choose Recommended, Battery Saver, Low, Balanced, High or Ultra graphics. Preset targets are 30 FPS on Low, 45 on Balanced and 60 on High. Limit the frame rate manually or use Recommended for sustained frame-time adaptation. Reload after switching quality to apply antialiasing changes. The simulation runs at 30 fixed steps per second in all modes.

## Local developer console

The server returns 404 at /developer unless a valid ADMIN_PASSWORD_HASH is configured. Keep the console on the Mac. In the game directory, run the following in zsh after building. Use a unique password of 14–256 characters. The prompt does not echo it.

~~~zsh
read -rs 'nmPassword?Developer password '
printf '\n'
export ADMIN_PASSWORD_HASH="$(printf '%s' "$nmPassword" | node tools/password.mjs)"
unset nmPassword
HOST=127.0.0.1 npm run play
~~~

Open [Developer on this Mac](http://127.0.0.1:2567/developer). The password helper uses a random salt and scrypt. Keep the hash in your private server environment. Never put it in a VITE variable. To disable the console, stop that process, run `unset ADMIN_PASSWORD_HASH` and start without it. Do not expose this route through a public proxy. The phone test server runs separately with the console disabled.

The server accepts local requests, checks Origin and a per-session request token for authenticated changes, and issues a 30-minute HttpOnly, SameSite Strict cookie. Five failed logins in a minute trigger throttling. Log out when done. Audit entries are appended to developer-audit.log or ADMIN_AUDIT_FILE outside the web root. Protect this log. Sessions, notices and balance changes are held in memory.

The monitor lists clients, rooms, bots, memory, server tick work and HTTP round-trip time. Maintenance blocks new joins. Remove disconnects a player from that room. Close room ends the room. Finish active rounds before applying global changes. The shotgun value is per pellet. Start a new sandbox after changing tuning. Bot difficulty values 0, 1 and 2 mean Easy, Normal and Hard.

The private test panel embeds a separate local simulation. Select a bot count and Start test match, then click inside the game for keyboard and sound. Debug grants, hit regions, collider lines and free camera operate there only. Move the free camera with WASD, Space and C. The audio debugger previews surfaces and weapons on either side. Record canvas captures the WebGL canvas only, without HTML overlays or audio, where MediaRecorder is available.

## Develop and verify

~~~sh
npm ci
npm run check
npm test
npx tsx tests/tracking.ts
npm run build
npm run test:access
node --import tsx tests/developer.mjs
node --import tsx tests/matches.mjs
node --import tsx tests/bot-movement.mjs
node tests/creator.mjs
node tests/profile.mjs
LOWFPS=1 node tests/profile.mjs
~~~

See [V1.5 verification](V15-VERIFICATION.md) and [archived V1.4 test results](TEST_RESULTS.md). The matches suite needs port 2567 free on loopback. The developer test uses an ephemeral local credential and removes its temporary audit file. The access suite reads the production files directly through Chrome request interception. Run `node tests/access.mjs match` for a full guided match with simulated touches. These checks need Chrome and no separately running server.

Run the development server with **npm run server** in one terminal and **npm run dev** in another. Visit http://localhost:5173. For production testing use **npm run play** so the social API, game and multiplayer share one origin. Stop any prior process on port 2567 before starting another.

For end-to-end tests, start **npm run play** on a clean local server. Run these commands from a second terminal with Chrome installed.

~~~sh
npm run test:net
PWA=1 npm run test:browser
npm run test:heroes
npm run test:casual
~~~

The hero suite also exercises fullscreen, the equipment viewer and each character in combat. The first command creates live test rooms. Use an isolated server. The second uses Playwright and tests a cache reload with network access disabled. In PowerShell set $env:PWA='1' before invoking npm run test:browser. Optional test variables SERVER and URL override the WebSocket and browser addresses respectively.

## Contents

- client/ contains rendering, character fitting, browser UI, settings, controls, audio and connection management.
- shared/ contains rules, weapon tuning, bot routes, Rapier movement, combat and the original-filename manifests. See [config.ts](shared/config.ts), [manifest.json](shared/manifest.json), [dialogues.json](shared/dialogues.json) and [sfx.json](shared/sfx.json).
- server/ contains Colyseus room lifecycle, validation, synchronization and health checks. Clients send controls. The server simulates at 30 Hz and sends snapshots at 15 Hz.
- public/ contains the 18 original runtime GLBs, audio, fonts, branding and app manifest. The production build copies these into dist/. The server only needs server-dist/ and runtime dependencies.
- tools/build.mjs builds the backend and generates the versioned service worker. The original one-time import scripts assets.mjs and sfx.mjs are provenance references requiring the earlier artist workspace and external source files. They are unnecessary for development, tests and production builds. The complete imported runtime files are included.
- [Test results and limitations](TEST_RESULTS.md) · [Asset credits](ASSET_LICENSES.md) · [Progress](PROGRESS.md) · [Asset audit](asset-audit.json)
