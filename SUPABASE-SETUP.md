# Supabase Free staging

The existing staging database is live in Singapore. Migrations 001 through 003 are already applied. Leave these tables intact. Render uses a restricted runtime role with TLS certificate verification. See [live results](STAGING-VERIFICATION.md).

For a separate installation, inspect projects first. Use an isolated Naadan-Militia-3D project in Singapore near Render, or Mumbai if appropriate. Check the organization is Free with capacity and no paid add-ons. Keep all public media on Pages. Never point QA at a live player database.

## Migration order

Check applied versions and schema first. Before any change to an existing database verify an independent restorable backup, data compatibility and ownership. Stop on a mismatch. On an empty Supabase project run these transaction scripts once, as the database owner, in order.

1. [001_social.sql](migrations/001_social.sql) creates the junction schema and initial constraints.
2. [002_supabase.sql](migrations/002_supabase.sql) links players to auth.users and revokes client role access.
3. [003_v161_beta.sql](migrations/003_v161_beta.sql) adds save_revision, counters, indexes and the deduplication table. Check for earlier versions missing save_revision and apply only reviewed missing additions. Do not rerun 001 or 002.

Keep junction outside the exposed Data API schemas. No public elevated RPC is needed. Inspect without reading private messages or player records.

```sql
select tablename, rowsecurity from pg_tables
where schemaname='junction' order by tablename;
select tablename,indexname from pg_indexes
where schemaname='junction' order by tablename,indexname;
select conrelid::regclass, pg_get_constraintdef(oid)
from pg_constraint where connamespace='junction'::regnamespace;
select r, has_schema_privilege(r,'junction','USAGE') as access,
has_table_privilege(r,'junction.messages','SELECT') as reads_messages
from unnest(array['anon','authenticated']) as r;
select pg_size_pretty(pg_database_size(current_database()));
```

Expect eight RLS tables, both roles denied, unique lowercase username, one link per unordered pair and unique match/player and processed game keys. Verify identity_owner and the save revision column. Use a restricted server role with only the needed junction schema usage, table DML, sequence access and matching RLS policies. Test the role before launch. A role without a policy cannot access RLS rows by default. Keep migration ownership separate. The [database report](DATABASE-OPTIMIZATION-REPORT.md) distinguishes local results.

## Secrets and redirects

Use the [session pooler](https://supabase.com/docs/guides/database/connecting-to-postgres) connection details from Connect for persistent IPv4 connections. Keep the region, hostname and username from that panel, encode the password portion and remove TLS query options. The Node client verifies certificates. Provide the authentic CA as DATABASE_CA if needed. Never disable verification. Store DATABASE_URL, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY only in the staging Render environment. Use a server credential authorized for Auth administration. No password or access key belongs in Git or screenshots.

Set the Supabase Auth Site URL and allowlist to the exact confirmed staging root with trailing slash. Include that same root with `?recover=1` for resets. No wildcard previews. Configure [email](AUTHENTICATION-SETUP.md) and [Google](GOOGLE-OAUTH-SETUP.md). Set the public URL and publishable key on Pages only after the backend is ready. Redeploy and check /health after the 15-second probe cache. Verify actual protected reads and writes with two accounts. An empty successful schema probe alone cannot prove either authorization or delivery.
