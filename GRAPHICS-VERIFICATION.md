# Graphics Verification — V1.6.1

## Preset Rename: `Auto` → `Recommended`
All user-facing references renamed cleanly to **`Recommended`** with backward compatibility migrating previously saved `'Auto'` → `'Recommended'`.

| Preset | Description |
|---|---|
| **Recommended** | Automatically adjusts graphics for your device. |
| **Battery Saver** | Reduces power consumption and rendering workload. |
| **Low** | Prioritizes smooth gameplay. |
| **Balanced** | Balances visual quality and performance. |
| **High** | Enhanced graphics and visual effects. |
| **Ultra** | Maximum visual quality on supported devices. |

## First-Launch Smart Defaults
- **Capable iPhone, iPad, Mac, Windows & Desktop** (`webgl2 && !softwareRenderer && score >= 4.0 && maxTextureSize >= 4096`): defaults to **`High`** on very first launch.
- **Android & low-performance / software-renderer devices**: defaults to **`Recommended`**.
- **Saved preferences respected**: never overwrites a user's saved preset; device-specific graphics settings are **never** synchronized across devices via cloud save.

## Player Guidance
- One-time non-blocking lobby banner on capable Apple/desktop devices starting on `High`: *"Enjoy enhanced graphics! If you experience lag, heating or reduced performance, switch to Recommended in Settings > Graphics for a smoother experience."* (`Got It` / `Open Graphics Settings`).
- Non-intrusive runtime slowdown tip (`gfxsuggest` event with 90s cooldown) if sustained degradation hits on `High` or `Ultra`: `Switch to Recommended` / `Keep Current Settings`.
- Emergency `FrameGovernor` safeguards remain active on `Recommended`.
