-- 0006: real student profile (full name, UNIQUE username, avatar). Additive only: nothing is dropped, renamed or rewritten,
-- existing profile rows (and everything that references them: progress, conversations, attempts) are untouched.

alter table public.profiles add column if not exists full_name  text;
alter table public.profiles add column if not exists username   text;
alter table public.profiles add column if not exists avatar_key text;            -- one of the built-in avatar keys, or a storage path later
alter table public.profiles add column if not exists username_changed_at timestamptz;

-- Format: stored lower-case; 3–20 chars; Latin letters, digits, "_" and "."; starts with a letter; no "..", no trailing dot.
-- (Latin-only on purpose: Arabic/Latin look-alike names cannot impersonate each other.)
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_username_format') then
    alter table public.profiles add constraint profiles_username_format check (
      username is null or (username = lower(username) and username ~ '^[a-z][a-z0-9_.]{2,19}$' and username !~ '\.\.' and username !~ '\.$')
    );
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_full_name_len') then
    alter table public.profiles add constraint profiles_full_name_len check (full_name is null or char_length(btrim(full_name)) between 2 and 60);
  end if;
end $$;

-- THE uniqueness guarantee lives here, in the database: two accounts can never hold the same username,
-- whatever the client does and however requests interleave. NULL (not chosen yet) is allowed many times.
create unique index if not exists profiles_username_uq on public.profiles (lower(username)) where username is not null;

-- Names nobody may take (they would look official or impersonate the project).
create table if not exists public.reserved_usernames (name text primary key check (name = lower(name)));
insert into public.reserved_usernames(name) values ('admin'),('administrator'),('root'),('support'),('moderator'),('system'),('official'),('teacher'),('staff') on conflict do nothing;
alter table public.reserved_usernames enable row level security;   -- no policy: only the security-definer functions below read it

-- Same normalisation for the check and the save.
create or replace function public.normalize_username(p text) returns text language sql immutable as $$ select lower(btrim(coalesce(p, ''))) $$;

-- Availability check (signed-in students only; returns a boolean, never other people's data).
-- The student's own current username counts as available (so "save" without changing it works).
create or replace function public.username_available(p_username text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare n text := public.normalize_username(p_username);
begin
  if auth.uid() is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if n !~ '^[a-z][a-z0-9_.]{2,19}$' or n ~ '\.\.' or n ~ '\.$' then return false; end if;
  if exists (select 1 from public.reserved_usernames r where r.name = n) then return false; end if;
  return not exists (select 1 from public.profiles p where lower(p.username) = n and p.id <> auth.uid());
end $$;

-- Save the student's own profile. The unique index decides conflicts atomically: if another request wins the race,
-- the loser gets {ok:false, error:'username_taken'} instead of an exception. Progress, grade and every other column are untouched.
-- error codes: not_authenticated | invalid_name | invalid_username | username_reserved | username_taken
create or replace function public.set_profile(p_full_name text, p_username text, p_avatar_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  n text := public.normalize_username(p_username);
  fn text := nullif(btrim(coalesce(p_full_name, '')), '');
  old text;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'not_authenticated'); end if;
  if fn is null or char_length(fn) not between 2 and 60 then return jsonb_build_object('ok', false, 'error', 'invalid_name'); end if;
  if n !~ '^[a-z][a-z0-9_.]{2,19}$' or n ~ '\.\.' or n ~ '\.$' then return jsonb_build_object('ok', false, 'error', 'invalid_username'); end if;
  if exists (select 1 from public.reserved_usernames r where r.name = n) then return jsonb_build_object('ok', false, 'error', 'username_reserved'); end if;
  if p_avatar_key is not null and char_length(p_avatar_key) > 80 then p_avatar_key := null; end if;

  select username into old from public.profiles where id = uid;
  begin
    insert into public.profiles (id, full_name, username, avatar_key, username_changed_at)
    values (uid, fn, n, p_avatar_key, now())
    on conflict (id) do update
      set full_name = excluded.full_name,
          username = excluded.username,
          avatar_key = coalesce(excluded.avatar_key, public.profiles.avatar_key),
          username_changed_at = case when public.profiles.username is distinct from excluded.username then now() else public.profiles.username_changed_at end;
  exception when unique_violation then
    return jsonb_build_object('ok', false, 'error', 'username_taken');
  end;
  return jsonb_build_object('ok', true, 'username', n, 'full_name', fn, 'avatar_key', p_avatar_key, 'changed', old is distinct from n);
end $$;

revoke all on function public.username_available(text), public.set_profile(text, text, text) from public, anon;
grant execute on function public.username_available(text), public.set_profile(text, text, text) to authenticated;
