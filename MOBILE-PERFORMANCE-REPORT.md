# Mobile Performance & Benchmark Report — V1.6

All measurements below were recorded locally in headless Google Chrome via Playwright (`--enable-unsafe-swiftshader`, warm loopback Node 24 server). Physical-device, thermal, and battery measurements have **not** been fabricated and remain on the physical-device checklist below.

## Before (V1.5) vs After (V1.6) — Local Measurements

| Metric | V1.5 Baseline | V1.6 Upgrade | Notes |
|---|---:|---:|---|
| Entry resource requests (pre-gameplay) | 12 files | 12 files | Zero GLB/physics/graphics/main downloaded before Play |
| Entry transfer size | 743,950 B | 747,703 B | +3.7 kB for V1.6 login card, adaptive profiler & fullscreen guide |
| Guest click → full lobby ready | 2,271 ms | 1,351 ms | Measured locally on warm loopback |
| Production Vite build time | — | 1.54 s | `tsc` + Vite + esbuild + Brotli |
| Brotli savings across eligible build assets | 16,450,608 B | 16,478,594 B | Precompressed once at build time |
| Health endpoint version | `1.5` | `1.6` | Verified via `/health` |
| Desktop 1280×720 active preset (Auto) | High | Ultra | Auto-detected `hardware+webgl`, WebGL2, 8 cores, 16 GB |
| Desktop 12s match FPS (Auto) | 29–30 FPS (Low cap test) | **60 FPS** (5 of 6 samples; 51 FPS dip on 6th) | Avg 60 FPS, p95 16.7–16.8 ms |
| Desktop draw calls / frame | 77–97 (Low) | 102–119 (Ultra w/ 2048px shadows) | Balanced/Low disable shadows and reduce particle cap |
| Mobile viewport tested (simulated) | 844×390 | 844×390 @ 2× DPR | Full 13-screen verification & zero overlaps |
| Automated unit/integration tests | 28/28 passed | **28/28 passed** | 8.82 s duration |
| Damage number DOM nodes | Created & removed per hit | **Pooled (max 18)** | Eliminates DOM churn during rapid fire |

## Optimization Highlights

- Zero-allocation `Float32Array(120)` ring buffer for frame-time tracking (`FrameGovernor`).
- Pooled floating damage number DOM nodes (`dmgPool`).
- Early distance/angle rejection in `AimAssistController` plus skipping the 3rd grip ray beyond 26 m on mobile touch.
- Scoped `touch-action: none` & gesture suppression strictly to active gameplay.
- Automatic `webglcontextlost` / `webglcontextrestored` recovery.
- `reducedMotion` skips water oscillation and camera shake.

## Physical-Device Testing Checklist (Not Yet Run on Hardware)

- [ ] Entry-level Android Chrome (verify Auto picks Low/Battery Saver, sustained 30 FPS, no thermal throttling stalls)
- [ ] Mid-range / Flagship Android Chrome (verify `beforeinstallprompt` Install App button, fullscreen landscape lock, touch comfort)
- [ ] iPhone Safari (verify `Add to Home Screen` PWA standalone mode, no pinch/double-tap zoom in combat, audio unlock, gyroscope permission)
- [ ] iPad / Tablet (verify tablet aim-assist profile & HUD scale)
- [ ] MacBook trackpad & Windows mouse (verify pointer lock, trackpad mode, dual key bindings)
- [ ] 20–30 minute sustained match session on physical phones (check frame-time stability and memory growth)
