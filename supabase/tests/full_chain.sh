# Applies the COMPLETE setup (migrations 0001..0011 + seeds) to a throwaway LOCAL Postgres that mimics Supabase (roles, auth.uid(), storage),
# with NO default grants (Supabase behaviour since 30 Oct 2026). Never touches a real project.
set -e
export PATH=/usr/lib/postgresql/16/bin:$PATH; PGT=${PGT:-/tmp/pgt}
D=$(cd "$(dirname "$0")/.." && pwd); W=$(mktemp -d)
P0="psql -h $PGT -p 5433 -U postgres -v ON_ERROR_STOP=1 -q"
$P0 -c "drop database if exists full_t" -c "create database full_t"
P="$P0 -d full_t"
$P <<'S'
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$; do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$; do $$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
-- no default privileges for the API roles on public (the new Supabase default)
revoke all on schema public from public; grant usage on schema public to anon, authenticated, service_role;
create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
create schema storage;
create table storage.buckets(id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:greatest(array_length(string_to_array(name,'/'),1)-1,0)] $$;
grant usage on schema storage to anon, authenticated; grant select, insert, update, delete on storage.objects to authenticated; grant select on storage.buckets to authenticated;
S
export COMPLAB_SQL_FILTER="$D/tests/novec.sh" DATABASE_URL="postgresql://postgres@/full_t?host=$PGT&port=5433"
echo "=== dry run"; bash "$D/load_seed.sh" --dry-run --no-seed | tail -3
echo "=== first run (fresh database)"; bash "$D/load_seed.sh"
echo "=== second run (nothing new must be applied)"; bash "$D/load_seed.sh" --no-seed | tee "$W/second.txt"
grep -q "^>> migrations/00\(0[0-9]\|10\)" "$W/second.txt" && { echo "FAIL: a migration was re-applied"; exit 1; } || echo "second-run-ok"
$P -At -c "select 'tables', count(*) from pg_tables where schemaname='public'" -c "select 'no_rls', string_agg(tablename, ',') from pg_tables where schemaname='public' and not rowsecurity" -c "select 'books', count(*) from public.books" -c "select 'chunks', count(*) from public.document_chunks" -c "select 'questions', count(*) from public.questions"
rm -rf "$W"; echo CHAIN-OK
