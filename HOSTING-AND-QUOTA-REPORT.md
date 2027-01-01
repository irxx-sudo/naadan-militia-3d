# Hosting & Free-Tier Quota Report — V1.6.1

Verified against official provider limits as of early 2027. **No paid services are enabled.**

## Architecture Summary

| Layer | Provider | Free Tier Limits | Measured Project Usage |
|---|---|---|---|
| Static Frontend + Assets | **Cloudflare Pages** | Unlimited bandwidth & static requests, **25 MiB/file**, **20,000 files**, 500 builds/mo | `44 MB` total, `99` files, largest file **`11 MB`** (`gameplay audio loop.mp3`), `map.glb` = `9.8 MB` |
| Real-Time Multiplayer | **Render (Singapore)** | 512 MB RAM, 0.1 CPU, 750 hrs/mo, 15 min idle sleep (~50–60s cold start), ephemeral disk | Server bundle only (`server-dist/index.mjs` + `291 KB` colliders); zero persistent files written |
| Auth & Essential DB | **Supabase** | **500 MB DB**, 5 GB egress + 5 GB cached egress/mo, **50,000 MAUs**, pauses after 7 days low activity, max 2 active projects | Compact rows only (no GLBs, no match ticks, max 20 matches/player, 30-day DM retention) |
| Local Device Data | Browser (`localStorage`, `IndexedDB`, Cache Storage) | Browser-managed | Graphics, HUD layouts, sensitivity, offline guest profile, cached static assets |

## Estimated Growth & Retention Assumptions *(Estimates, not guarantees)*

- **1,000 registered players:** ~2 MB for `players`, ~5–15 MB for 20-match summaries (`20,000` rows max), ~10–30 MB for 30-day active private messages → **~17–47 MB total** (< 10% of Supabase's 500 MB free DB!).
- **10,000 registered players:** ~170–470 MB total depending on chat activity — approaching the 500 MB free DB limit; shorten DM retention to 14 days or upgrade to Supabase Pro ($25/mo) only when genuinely needed.
- **Render Free bottleneck:** Real-time CPU/RAM (~1–3 active 8-player rooms comfortably on 0.1 CPU / 512 MB RAM). Upgrade to Render Starter ($7/mo) only once concurrent matches regularly hit cold starts or CPU limits.
- **Frontend bandwidth:** Cloudflare Pages serves unlimited static egress for free, eliminating Render bandwidth pressure.

## Cloudflare R2 Decision
**Not needed in V1.6.1.** Every file is under Cloudflare Pages' 25 MiB limit (`11 MB` max). Only consider R2 if future maps/videos exceed 25 MiB per file.
