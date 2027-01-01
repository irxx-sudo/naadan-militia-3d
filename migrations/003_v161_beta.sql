-- Apply once after 001_social.sql and 002_supabase.sql.
-- Purely additive migration for V1.6.1 Public Beta Ready:
--   - Compact aggregate stats (deaths, best_streak)
--   - Leaderboard index for low-cost top-player queries
--   - Idempotent match reward guard (prevents double XP on reconnect/retry)
--   - Automatic 20-match-per-player retention pruning handled by server record()
--   - Zero gameplay-tick tables; all real-time match state stays in Colyseus memory.
begin;
set local search_path=junction;

alter table players add column if not exists save_revision integer not null default 0;
alter table players add column if not exists deaths int default 0;
alter table players add column if not exists best_streak int default 0;
alter table players add column if not exists updated_at timestamptz default now();

-- Speed up global & friends leaderboard lookups on free-tier PostgreSQL
create index if not exists players_leaderboard on players(xp desc, name) where not hidden;
create index if not exists matches_played on matches(played desc);

-- Idempotency table storing only completed match UUIDs (tiny rows, pruned > 90 days)
create table if not exists processed_games(
  game uuid primary key,
  recorded_at timestamptz default now()
);

alter table processed_games enable row level security;
revoke all on table processed_games from public;
create index if not exists guard_age on processed_games(recorded_at);
create index if not exists message_age on messages(sent);
create index if not exists incoming_links on links(dst);
create index if not exists invite_age on invites(expires);
revoke all on schema junction from public;
commit;
