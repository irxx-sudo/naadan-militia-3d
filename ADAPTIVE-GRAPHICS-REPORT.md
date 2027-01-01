# Adaptive Graphics Report — V1.6

Module: `client/graphics.ts` integrated into `client/render.ts`.

## Presets

| Preset | Target FPS | Mobile DPR Cap | Desktop DPR Cap | Camera Far | Shadows | Anisotropy | Max Particles | Workload Tier |
|---|---:|---:|---:|---:|---|---:|---:|---|
| Battery Saver | 30 | 0.65× | 0.72× | 135 m | Off | 1× | 18 | Low |
| Low | 30 | 0.78× | 0.85× | 160 m | Off | 1× | 32 | Low |
| Balanced | 45 | 1.00× | 1.10× | 220 m | 1024 px | 2× | 64 | Moderate |
| High | 60 | 1.25× | 1.40× | 340 m | 2048 px | 4× | 100 | High |
| Ultra | 60 | 1.50× | 1.75× | 390 m | 2048 px | 8× | 120 | High |
| Auto | Adaptive | Device-matched | Device-matched | Dynamic | Dynamic | Dynamic | Dynamic | Dynamic |

## Device Capability Detection

1. Checks WebGL2 availability, `MAX_TEXTURE_SIZE`, and renderer string (flags software renderers like SwiftShader/llvmpipe).
2. Reads `navigator.hardwareConcurrency` and `navigator.deviceMemory` when supported.
3. If fewer than two hardware signals are exposed (common on Safari/iOS), runs a fast synchronous CPU micro-benchmark fallback (`benchmark-fallback`).
4. Accounts for touchscreen input (`pointer: coarse` / `maxTouchPoints > 1`) and high-DPI mobile viewports.

## Frame-Time Stability Governor (`FrameGovernor`)

- Uses a fixed-size `Float32Array(120)` ring buffer (zero per-frame heap allocations).
- Computes rolling average FPS, p95 frame time, and 1% low FPS.
- Steps down render scale (`-0.10×` DPR per intervention, floor `0.55×`) when sustained degradation occurs (`p95Ms > budget * 1.28` or `avgFps < target * 0.80`).
- Drops shadow/perimeter detail only after DPR hits minimum and degradation persists.
- Restores quality conservatively (minimum 9 s cooldown and 5 consecutive comfortable evaluations) to avoid visible thrashing.

## Fairness & Honesty Guarantees

- Graphics settings **never** alter combat damage, hitboxes, projectile speed, movement speed, or server validation (30 Hz fixed simulation).
- The UI displays **measured** frame times, active preset, and workload tier only. No hardware temperature or battery percentage numbers are fabricated.
