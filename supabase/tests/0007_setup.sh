# Builds the test DB (0001, 0002, 0005, 0006 as in 0006_setup.sh), stubs Supabase's storage schema, applies 0007 twice (idempotence).
set -e
export PATH=/usr/lib/postgresql/16/bin:$PATH
export PGT=${PGT:-/tmp/pgt}
bash "$(dirname "$0")/0006_setup.sh" > /dev/null
P="psql -h $PGT -p 5433 -U postgres -d t -v ON_ERROR_STOP=1 -q"
$P <<'S'
create schema storage;
create table storage.buckets(id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text, owner uuid);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$ select (string_to_array(name,'/'))[1:greatest(array_length(string_to_array(name,'/'),1)-1,0)] $$;
grant usage on schema storage to anon, authenticated; grant select, insert, update, delete on storage.objects to authenticated; grant select on storage.buckets to authenticated;
S
$P -f "$(dirname "$0")/../migrations/0007_chat_history_avatars_books.sql"
echo "--- re-run 0007 (idempotent) ---"; $P -f "$(dirname "$0")/../migrations/0007_chat_history_avatars_books.sql" && echo idempotent-ok
# Supabase gives the API roles default privileges on public/storage tables; RLS is what restricts them (mimicked here).
$P -c "grant select, insert, update, delete on all tables in schema public to authenticated; grant all on all functions in schema public to authenticated; grant select on all tables in schema public to anon" 
