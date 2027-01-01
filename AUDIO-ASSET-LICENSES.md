# Audio Asset Licenses — V1.6

All original audio assets from V1.5 were preserved untouched. No third-party copyrighted audio was added.

| Category | Source / Provenance | License / Rights |
|---|---|---|
| Main menu & gameplay background music (`public/audio/*.mp3`) | Original project files preserved from V1.5 | Kappa Interactive / supplied project assets |
| 21 Malayalam quick-chat voice recordings (`public/audio/Game_dialogues/*.mp3`) | Original project recordings preserved from V1.5 (see `shared/dialogues.json`) | Kappa Interactive / supplied project assets |
| Weapon one-shots (`client/shots.ts`) | Procedurally synthesized in-browser via Web Audio API | Original code (Kappa Interactive) |
| 32 surface footstep variants (`client/steps.ts`) | Procedurally synthesized in-browser via Web Audio API (8 surfaces × 4 variants) | Original code (Kappa Interactive) |
| V1.6 UI/result chimes (`chime()` in `client/audio.ts`) | Procedurally synthesized oscillator tones (`invite`, `countdown`, `victory`, `defeat`, `reward`) | Original code (Kappa Interactive) |
| Environment loops (`public/sfx/wind.mp3`, `water.mp3`, `engine.mp3`, etc.) | Preserved from V1.5 (see `ASSET_LICENSES.md`) | Preserved under existing `ASSET_LICENSES.md` terms |

## V1.6 Audio Engine Additions

- Output shaping EQ (`Stereo Headphones` HRTF, `Mobile Speaker` 160 Hz high-pass, `Bluetooth Audio`).
- Dynamic range compressor profiles (`Studio`, `Balanced`, `Night`).
- Automatic mute when browser tab is hidden (configurable).
