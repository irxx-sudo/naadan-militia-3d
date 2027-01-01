# Fullscreen & PWA Report — V1.6

Module: `client/fullscreen.ts`, `index.html`, `public/app.webmanifest`, `tools/sw.js`.

## Behavior by Platform

- **Desktop (Chrome / Edge / Firefox / Safari):** Requests fullscreen cleanly during Play gesture (`Offline battle` or top-bar fullscreen button). Handles `fullscreenchange`, `webkitfullscreenchange`, and Escape properly.
- **Android Chrome:** Requests fullscreen with `{ navigationUI: 'hide' }` where permitted, captures `beforeinstallprompt` to offer a one-tap **Install App Now** button in the fullscreen guide, and attempts landscape orientation lock where supported.
- **iPhone / iPad (iOS Safari):** Respects Safari's lack of arbitrary fullscreen APIs. Displays a clean, dismissible **Add to Home Screen** walkthrough for true standalone landscape PWA launch.
- **Rejection Backoff:** If the browser rejects a fullscreen request, the app marks `rejected = true` and does not repeatedly spam fullscreen prompts on subsequent clicks (manual fullscreen button still allows retrying).
- **Dismiss Persistence:** "Do not show this guide again" stores `naadan.fullscreenGuideDismissed=1` in `localStorage`.

## Orientation & Accessibility

- Portrait phone viewports show a clean `#portrait` **Turn your phone** screen and hide `#gate` cleanly.
- Rotating back to landscape triggers input clearing (`clear()`) and viewport resize so controls never get stuck.
- Menus, login forms, and legal/social dialogs allow accessibility zoom and text selection (`user-scalable=yes, maximum-scale=5` in viewport meta), while active gameplay locks touch gestures strictly on `#view`, `#hud`, and `#touch`.

## Service Worker Caching

- Cache key bumped to `junction-16-<hash>`.
- Excludes `/api/`, `/matchmake`, `/developer`, and `/health` from the offline cache.
- Preserves byte-range streaming support for Safari audio playback.
