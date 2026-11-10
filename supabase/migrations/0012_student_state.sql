-- 0012: the web app's own progress (XP, achievements, missions, challenge history, quiz answers, reading positions) per student,
-- so a student finds it on any device. Lesson completion keeps going to student_progress (shared with the Flutter app).
-- Additive only: one new table; nothing existing is dropped, renamed or rewritten. Idempotent.
create table if not exists public.student_state (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  state      jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.student_state enable row level security;
drop policy if exists student_state_self_all on public.student_state;
create policy student_state_self_all on public.student_state for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update on public.student_state to authenticated;
grant select, insert, update, delete on public.student_state to service_role;
-- a snapshot is small (counters and ids), but cap it so a broken client can never write megabytes
do $$ begin
  alter table public.student_state add constraint student_state_size check (pg_column_size(state) < 512000);
exception when duplicate_object then null; end $$;
