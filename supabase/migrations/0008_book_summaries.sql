-- Chapter summaries («تلخيص») saved per student, so a chapter is summarised once and reopened later; regenerate overwrites.
-- Written ONLY by the Edge Function (service role) after it has read the whole chapter from book_pages; a student can read and delete only their own rows.
create table if not exists public.book_summaries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  book_id       uuid not null references public.books(id) on delete cascade,
  chapter_index int  not null check (chapter_index >= 0),
  chapter_title text not null default '',
  body          text not null,                       -- Markdown with the fixed sections
  meta          jsonb not null default '{}'::jsonb,  -- chunks, chars, page label, warnings
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, book_id, chapter_index)
);
create index if not exists book_summaries_user_idx on public.book_summaries (user_id, book_id);
alter table public.book_summaries enable row level security;
drop policy if exists book_summaries_self_read on public.book_summaries;
create policy book_summaries_self_read on public.book_summaries for select to authenticated using (user_id = auth.uid());
drop policy if exists book_summaries_self_delete on public.book_summaries;
create policy book_summaries_self_delete on public.book_summaries for delete to authenticated using (user_id = auth.uid());
-- no insert/update policy for clients: the service role (Edge Function) writes.
