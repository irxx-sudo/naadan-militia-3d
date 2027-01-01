# Graphics and mobile regression

The six presets are Recommended, Battery Saver, Low, Balanced, High and Ultra. Recommended retains adaptive quality. The simulated device test returned High for capable iPhone, iPad, Mac and Windows profiles, Recommended for Android and the software renderer. These were mocked capability checks. Chrome confirmed the enhanced graphics message and dismissal. A local worker upgrade migrated Auto to Recommended and retained a manually chosen Balanced preset through reload.

Chrome exercised all four character rigs, eight equipment entries, flight and shooting, scope, pickups, fullscreen guidance and the complete 75-second touch tutorial. Keyboard-only movement, firing, settings and pause worked. Simulated touches exercised simultaneous movement, flight, aim, fire and cancellation. The HUD editor was initially blocked by overlay pointer handling. After the CSS fix, drag/save and 36 two-, three- and four-finger layout combinations passed. Offline reload, local worker activation and saved preference checks passed.

## Measurements

| Browser sample | First interaction | Initial resource bytes | Guest to home | Low preset |
| --- | ---: | ---: | ---: | --- |
| Earlier local V1.5 reference | 104 ms | 743,950 | 1,387 ms | 30 FPS, 885 px |
| Local V1.6.1 minute run | 80 ms | 786,234 | 1,310 ms | 30 FPS, 1,003 px |
| Live Pages V1.6.1 after offline fix | 493 ms | 749,009 | 7,910 ms | 30 FPS, 1,003 px over two samples |

These are individual runs with different paths, caches and rendering sizes. Transfer numbers use browser resource timing before the full home download and exclude the main HTML. The local reference preceded the final HUD and worker fixes. No reliable speedup can be inferred. The live build took several seconds to reach the full lobby.

In a 1180 × 680 automated Chrome session with software WebGL permitted, 30 two-second Low samples all reported a rounded 30 FPS while moving. Used JS heap went from 16.85 to 18.06 MB. Draw calls went from 84 to 78 and textures from 33 to 39. Separate six-player 844 × 390 profiles recorded p95 browser callback intervals of 18.5 and 18.4 ms and 181 and 180 simulation steps. Browser callbacks are not GPU throughput.

Check Apple and Android hardware for true preset choice, heat, battery use, touch comfort, pinch/double-tap behavior, audio, safe areas and installed PWA resumption. No native application build was undertaken.
