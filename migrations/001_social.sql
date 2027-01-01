begin;
create schema junction;
revoke all on schema junction from public;
set local search_path=junction;
create table players(
 id uuid primary key, name text not null, avatar int not null, skin int not null,
 save jsonb not null, hidden boolean default false, seen timestamptz default now(),
 kills int default 0, wins int default 0, matches int default 0, xp int default 0
);
create unique index usernames on players(lower(name));
create table links(
 src uuid references players on delete cascade, dst uuid references players on delete cascade,
 accepted boolean default false, check(src<>dst), primary key(src,dst)
);
create unique index pair on links(least(src,dst),greatest(src,dst));
create table filters(
 src uuid references players on delete cascade, dst uuid references players on delete cascade,
 blocked boolean default false, muted boolean default false, primary key(src,dst)
);
create table messages(
 id bigserial primary key, src uuid references players on delete cascade, dst uuid references players on delete cascade,
 body text not null check(length(body) between 1 and 320), sent timestamptz default now(), unread boolean default true
);
create index threads on messages(dst,src,id desc);
create table reports(id bigserial primary key, src uuid references players on delete set null, dst uuid references players on delete set null, reason text, created timestamptz default now());
create table invites(src uuid references players on delete cascade,dst uuid references players on delete cascade,room text,expires timestamptz,primary key(src,dst));
create table matches(game uuid, player uuid references players on delete cascade, outcome text, kills int, deaths int, played timestamptz default now(), primary key(game,player));
create index history on matches(player,played desc);
do $$declare t text;begin
 for t in select tablename from pg_tables where schemaname='junction' loop
 execute format('alter table junction.%I enable row level security',t);
 end loop;
end$$;
revoke all on all tables in schema junction from public;
revoke all on all sequences in schema junction from public;
commit;
