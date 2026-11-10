set -e
export PATH=/usr/lib/postgresql/16/bin:$PATH
P="psql -h ${PGT:-/tmp/pgt} -p 5433 -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists t" -c "create database t" 
P="$P -d t"
$P <<'S'
do $$ begin create role anon nologin; exception when duplicate_object then null; end $$; do $$ begin create role authenticated nologin; exception when duplicate_object then null; end $$; do $$ begin create role service_role nologin bypassrls; exception when duplicate_object then null; end $$;
create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
grant usage on schema auth to anon, authenticated;
S
# real 0001 minus pgvector (not installable here): vector(n) -> float8[]; vector indexes dropped
sed -e '/create extension if not exists vector/d' -e 's/vector([0-9]*)/float8[]/g' "$(dirname "$0")"/../migrations/0001_schema.sql | grep -vi "ivfflat\|hnsw\|vector_" > 0001_t.sql
$P -f 0001_t.sql 2>&1 | tail -3
sed -e "/extension if not exists vector/d" -e "s/vector([0-9]*)/float8[]/g" "$(dirname "$0")"/../migrations/0002_ingestion_search.sql | grep -vi "ivfflat\|hnsw" > 0002_t.sql; $P -f 0002_t.sql 2>&1 | grep -i error | head -3
$P -f "$(dirname "$0")"/../migrations/0005_app_access.sql 2>&1 | tail -2
# legacy data BEFORE 0006: 3 old students with profile rows, progress rows
$P <<'S'
insert into auth.users(id,email) values ('00000000-0000-0000-0000-00000000000a','a@x'),('00000000-0000-0000-0000-00000000000b','b@x'),('00000000-0000-0000-0000-00000000000c','c@x');
insert into public.profiles(id,display_name) values ('00000000-0000-0000-0000-00000000000a','قديم أ'),('00000000-0000-0000-0000-00000000000b','قديم ب');
S
$P -f "$(dirname "$0")"/../migrations/0006_student_profile.sql
echo "--- re-run 0006 (idempotent) ---"
$P -f "$(dirname "$0")"/../migrations/0006_student_profile.sql && echo idempotent-ok
$P -c "select id, display_name, full_name, username from public.profiles order by id"
