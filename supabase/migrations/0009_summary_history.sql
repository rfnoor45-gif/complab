-- سجل الملخصات (summary history). Builds on 0008 (book_summaries: one row per student + book + chapter, written by the Edge Function, read/deleted by the student under RLS).
-- Adds what a history list needs without joins: the book title, the subject (id + name) at the time of creation, a fast list/search function and an index on recency.
alter table public.book_summaries add column if not exists book_title   text not null default '';
alter table public.book_summaries add column if not exists subject_id   uuid references public.subjects(id) on delete set null;
alter table public.book_summaries add column if not exists subject_name text not null default '';
create index if not exists book_summaries_user_recent_idx on public.book_summaries (user_id, updated_at desc);

-- Arabic-insensitive text for searching: no diacritics / tatweel, alef variants → ا, ى → ي, ة → ه, lower-case.
create or replace function public.ar_norm(t text) returns text language sql immutable parallel safe as $$
  select translate(lower(regexp_replace(coalesce(t, ''), '[ً-ْـ]', '', 'g')), 'أإآٱىة', 'اااايه')
$$;

-- The caller's own summaries, newest first, optionally filtered by a search text (book, subject, chapter title or any word of the summary).
-- SECURITY INVOKER: row-level security applies, and the function also filters on auth.uid() itself. The body is NOT returned in the list (open one by id to read it).
create or replace function public.list_my_summaries(q text default null, lim int default 100)
returns table (id uuid, book_id uuid, book_title text, subject_id uuid, subject_name text, chapter_index int, chapter_title text, snippet text, created_at timestamptz, updated_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select s.id, s.book_id, s.book_title, s.subject_id, s.subject_name, s.chapter_index, s.chapter_title,
         left(btrim(regexp_replace(coalesce(substring(s.body from '##\s*الفكرة الرئيسية\s*' || E'\n' || '([^#]*)'), s.body), '[#*_>`\s-]+', ' ', 'g')), 160) as snippet,
         s.created_at, s.updated_at
  from public.book_summaries s
  where s.user_id = auth.uid()
    and (q is null or btrim(q) = ''
         or public.ar_norm(s.book_title || ' ' || s.subject_name || ' ' || s.chapter_title || ' ' || s.body)
            like '%' || replace(replace(replace(public.ar_norm(btrim(q)), '\', '\\'), '%', '\%'), '_', '\_') || '%')
  order by s.updated_at desc
  limit least(greatest(coalesce(lim, 100), 1), 200)
$$;
revoke all on function public.list_my_summaries(text, int) from public, anon;
grant execute on function public.list_my_summaries(text, int) to authenticated;
-- delete: the existing policy book_summaries_self_delete (0008) lets a student delete only their own rows; nothing else to add.
