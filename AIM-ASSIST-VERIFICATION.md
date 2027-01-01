# Aim Assistance Verification — V1.6

Module: `client/assist.ts` (enhanced single `AimAssistController`, no duplicate scripts).

## Multi-Device Profiles

| Device Mode | Cone Multiplier | Near-Target Slowdown | Tracking Factor | Target Hysteresis |
|---|---:|---:|---:|---:|
| Touch (Phone) | 1.18× | 34% | 1.15× | 0.92 |
| Tablet | 1.10× | 30% | 1.05× | 0.88 |
| Keyboard-only | 1.08× | 22% | 1.08× | 0.86 |
| Trackpad | 0.96× | 24% | 0.92× | 0.82 |
| Mouse | 0.72× | 14% | 0.62× | 0.75 |

## Weapon Scaling

- Kasavu Rifle: `1.00×`
- Auto-Spark SMG: `1.05×`
- Air-Burst Shotgun: `0.86×` (shorter distance cap `0.62×`)
- Thenga Launcher: `0.82×`
- Paddy-Field Sniper: `0.68×` (scoped cone tightened, extended range `1.9×`)
- Urumi Knife / Elaneer Shield: `0` (disabled)
- Chenda Cannon: `0.92×`

## Safety & Fair-Play Checks Verified

Automated test `tests/game.test.ts` (`aim support is bounded, manual, visibility and team gated on ground and in flight`) passed on V1.6 confirming:
- Never auto-fires.
- Never forces headshots (tracks torso center height).
- Never targets teammates or spawn-protected opponents.
- Never tracks enemies behind walls (raycast visibility checks from eye, pivot, and grip on close/medium targets).
- Immediately releases when the player moves/flicks away (`release = 0.16s`).
- Operates strictly on local look angles prior to standard input packet submission — zero target IDs or hitbox overrides ever sent to the server.
