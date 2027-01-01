-- Apply once after 001 in the Supabase SQL editor as database owner.
begin;
alter table junction.players add constraint identity_owner foreign key(id) references auth.users(id) on delete cascade;
revoke all on schema junction from anon, authenticated;
revoke all on all tables in schema junction from anon, authenticated;
revoke all on all sequences in schema junction from anon, authenticated;
commit;
