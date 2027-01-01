# Database Optimization Report — V1.6.1

## What IS Stored in Supabase (Compact Only)
- `junction.players`: identity UUID, username, avatar index, selected hero index, compact JSONB `save` (hero outfit indices + non-hardware preferences), aggregate counters (`kills`, `deaths`, `wins`, `matches`, `xp`, `best_streak`).
- `junction.links`: friend relationships (`src`, `dst`, `accepted`).
- `junction.filters`: mute / block flags.
- `junction.messages`: private messages (max 320 chars, **30-day automatic retention**).
- `junction.invites`: temporary room invites (3-minute expiration).
- `junction.reports`: moderation reports.
- `junction.matches`: **most recent 20 match summaries per player** (pruned automatically inside `record()`).
- `junction.processed_games`: match UUID idempotency guard (**90-day automatic retention**).

## What Is NEVER Stored in Supabase
- Player positions, rotations, inputs, bullets, shots, damage events, fuel, bot state, live scores, frames, graphics telemetry, GLB models, textures, audio, or unlimited chat history.

## Query Optimizations Implemented
1. **15-second in-memory leaderboard cache** (`topCache`) invalidated only when `record()` finishes a match.
2. **Partial leaderboard index** (`players_leaderboard` where `not hidden`) + `matches_played` index.
3. **Pagination**: private messages fetch 25 messages per page (`before` cursor); older messages load on demand.
4. **Idempotent match reward recording**: `processed_games` prevents double XP on retry/reconnect.
5. **Debounced dirty saves** (`650 ms`) and **no hardware settings synced** across devices.
6. **Zero gameplay-tick DB traffic**: all active combat runs in Colyseus RAM.
7. **Free-tier pool tuning**: `max: 4`, `idleTimeoutMillis: 30000`, `connectionTimeoutMillis: 5000`.
