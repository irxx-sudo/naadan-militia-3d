# NAADAN MILITIA 3D V1.6 — Mobile Revolution

Studio: **Kappa Interactive** · Upgrade from V1.5 — Combat & Social

## What's New in V1.6

### 1. Adaptive Device-Based Graphics Engine (`client/graphics.ts`)
- Added **Auto (recommended)**, **Battery Saver**, **Low**, **Balanced**, **High**, and **Ultra** presets.
- Evaluates WebGL capabilities, `MAX_TEXTURE_SIZE`, renderer string, CPU cores (`hardwareConcurrency`), `deviceMemory` (where supported), viewport/DPR, touchscreen state, and `prefers-reduced-motion`.
- Includes a lightweight CPU micro-benchmark fallback when hardware hints are unavailable (such as Safari/iOS).
- Added a zero-allocation ring-buffer `FrameGovernor` that monitors rolling average FPS, p95 frame time, and 1% low FPS with conservative step-down/restore hysteresis to prevent oscillation.
- Added honest live telemetry (active preset, recommended preset, workload tier, scale, avg FPS, p95 ms) — never fabricating device temperature or battery percentage measurements.
- Added `webglcontextlost` and `webglcontextrestored` recovery handlers.
- Added optional Kerala village lighting moods reusing existing geometry: **Sunny Kerala**, **Golden Evening**, and **Monsoon Mist**.

### 2. Mobile Input, Accidental Zoom Fix & HUD Customizer
- Scoped `touch-action: none`, gesture blocking (`gesturestart`/`gesturechange`/`gestureend`), double-tap zoom suppression, and drag suppression strictly to `#view`, `#hud`, and active gameplay — preserving accessibility zoom and text selection in login, auth, and menu dialogs.
- Upgraded `client/input.ts` with resilient pointer capture handling (`pointerdown`, `pointermove`, `pointerup`, `pointercancel`, `lostpointercapture`), floating joystick clamping, and stuck-input clearing on `blur`, `visibilitychange`, `orientationchange`, and `pagehide`.
- Upgraded `client/layout.ts` HUD Customizer with instant **2-Finger**, **3-Finger**, **4-Finger**, and **Left-Handed** presets, **snap-to-grid**, size/opacity sliders, optional hide toggles, and **left-side fire button** toggle.

### 3. Intelligent Multi-Device Aim Assistance (`client/assist.ts`)
- Enhanced the existing `AimAssistController` (no duplicate scripts) with device-aware profiles for **touch**, **tablet**, **trackpad**, **keyboard**, and **mouse**.
- Added weapon-specific scaling, distance attenuation, airborne/moving target smoothing, early rejection before raycasts, and skip of the 3rd grip ray on far mobile targets (>26 m).
- Preserves strict fair-play guarantees: never auto-fires, never forces headshots, never targets teammates or spawn-protected enemies, never tracks through walls, and yields immediately to manual override.

### 4. Performance & Memory Optimization
- Pooled floating damage number DOM elements (`dmgPool`) in `client/render.ts` to eliminate repeated DOM creation/destruction during rapid combat.
- Maintained fixed 30 Hz authoritative simulation decoupled from adaptive rendering FPS.
- Respects `reducedMotion` for camera shake and animated water.

### 5. Fullscreen, PWA & Orientation (`client/fullscreen.ts`)
- Added smart fullscreen entry/exit with user-gesture awareness and rejection backoff (never repeatedly triggers rejected requests).
- Added a dismissible **Play in Fullscreen** guide with tailored instructions for **iOS Safari**, **Android Chrome** (with native `beforeinstallprompt` button when supported), and **Desktop PC & Mac**, plus landscape rotation notice and persistent "Do not show again" preference.
- Upgraded `index.html` with mobile web app meta tags and bumped Service Worker cache key to `junction-16-`.

### 6. UI/UX Redesign (`client/boot.ts`, `client/main.ts`, `client/ranks.ts`, `client/v16.css`)
- Redesigned Login / Entry screen with hero art, V1.6 badge, Google/Email auth triggers (honest unconfigured notice when Supabase env vars are missing — never fakes login), guest play, quick Offline/Training launch, password visibility toggle, and Terms & Privacy modal.
- Enhanced Main Lobby with **Missions** tab, **Fullscreen guide** button, **Share invite** (Web Share / WhatsApp link), `?join=CODE` auto-join support, and non-blocking guided **Lobby Tour** overlay.
- Upgraded **Heroes Gallery** with `Default Heroes` / `Custom Heroes` tabs and a distinct dashed gold **CREATE YOUR HERO** card (editor opens only on demand).
- Upgraded **Settings** into clean tabs: **Graphics**, **Controls**, **Audio**, and **About**.
- Upgraded **Eliminated / Respawn** screen with circular gold countdown ring, highlighted standings, and real match telemetry (`damageDealt`, `airtime`, `bestStreak`, equipped weapon).
- Added **Training Ground** progress bar and checklist panel with device-specific prompts.

### 7. Audio Engine & Local Progression (`client/audio.ts`, `client/missions.ts`)
- Added audio output shaping presets (**Stereo Headphones** with HRTF panning, **Mobile Speaker** with high-pass filter, **Bluetooth Audio**), **Dynamic Range** modes (**Studio**, **Balanced**, **Night**), mute-when-minimized toggle, and synthesized UI/match result chimes (`invite`, `countdown`, `victory`, `defeat`, `reward`).
- Added deterministic daily-seeded local **Missions** and lifetime **Achievements** backed strictly by real player stats (no fabricated counts or rankings).

### 8. Preserved V1.5 Assets & Systems
- All 4 original Kerala heroes, 18 GLB models & rigs, animations, Kerala village map, 8 weapons/pickups, original logo/icons/artwork, 21 Malayalam dialogue recordings, background music, hero creator, Supabase/PostgreSQL social & auth infrastructure, Colyseus rooms, developer console, and desktop bindings preserved intact.
- Recoverable V1.5 source backup saved prior to edits.
