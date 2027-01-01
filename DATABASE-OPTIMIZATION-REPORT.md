# Database verification and retention

Local PGlite ran 001, 002 and 003 in order with a test auth.users table and simulated roles. All eight tables had RLS. Anonymous and authenticated direct message reads failed. Cases covered player and hero persistence, private thread isolation, friend direction, unread count, block, one-use invite, stale save rejection, personal mission data and denial of client-written competitive XP. This is not a live Supabase audit.

## Accounting

- The server mints UUIDv7 round identifiers. One SQL statement inserts the guard, inserts eligible authenticated summaries, updates aggregates and prunes to 19 previous summaries plus the new one. XP equals 30 plus 10 per kill plus 60 for a win. The client never supplies ranked points.
- Measured 21 SQL submissions for 21 two-player completions. One submission changes several rows. Duplicate processing, a forced SQL error with rollback, retry, a 20-result history and expired replay were tested locally. Games older than 24 hours are rejected even after the 90-day guard is purged. Failed writes are logged without a durable retry queue. An outage during completion can lose a result.
- Maximum four PostgreSQL connections. Menu inbox polling can make three statements per refresh including a conditional presence update. At a six-second interval a continuously open menu could make 600 inbox calls and 1,800 SQL statements per hour, plus Auth lookups. Verify actual usage under live conditions. No movement, live shots, fuel, simulation frames, media uploads or Supabase realtime channels are required.
- Dirty account saves use a revision check. Up to 24 custom hero descriptions reference existing assets. Save whitelisting excludes hardware preferences and controls. Personal counters used for achievements and daily missions are separate from ranked totals. Local storage retains preferences, IndexedDB holds summaries and Cache Storage holds game files.
- Private messages are paged 25 at a time, limited to 320 characters, and expire after 30 days. Invites expire after three minutes. Cleanup runs at startup and hourly while awake, so physical deletion can lag. Rankings are limited to 30 entries and cached by viewer for 15 seconds. History returns at most 20. The contacts query is capped at 100 and does not page beyond that. Review moderation report retention separately before public use.

See [migration checks](SUPABASE-SETUP.md) and [cost model](HOSTING-AND-QUOTA-REPORT.md).
