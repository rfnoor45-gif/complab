-- Summaries of a manual PAGE RANGE («لخص الصفحات من 7 إلى 12») next to the chapter summaries of 0008/0009.
-- Every summary is its own row, identified by its scope: 'ch:<chapter_index>' for a chapter, 'pg:<from>-<to>' for printed pages.
-- Old rows become 'ch:<chapter_index>' (nothing is lost); the old one-row-per-chapter rule is replaced by one row per scope.
alter table public.book_summaries add column if not exists scope_key text;
alter table public.book_summaries add column if not exists page_from int check (page_from is null or page_from >= 1);
alter table public.book_summaries add column if not exists page_to   int check (page_to is null or page_to >= 1);
alter table public.book_summaries add column if not exists title     text not null default '';
update public.book_summaries set scope_key = 'ch:' || chapter_index where scope_key is null;
alter table public.book_summaries alter column scope_key set not null;
alter table public.book_summaries alter column scope_key set default '';
alter table public.book_summaries drop constraint if exists book_summaries_user_id_book_id_chapter_index_key;
create unique index if not exists book_summaries_scope_uq on public.book_summaries (user_id, book_id, scope_key);

-- the list now also returns the scope (range + title) so the history can show «ص 7–12»
drop function if exists public.list_my_summaries(text, int);
create or replace function public.list_my_summaries(q text default null, lim int default 100)
returns table (id uuid, book_id uuid, book_title text, subject_id uuid, subject_name text, chapter_index int, chapter_title text, title text, scope_key text, page_from int, page_to int, snippet text, created_at timestamptz, updated_at timestamptz)
language sql stable security invoker set search_path = public as $$
  select s.id, s.book_id, s.book_title, s.subject_id, s.subject_name, s.chapter_index, s.chapter_title, s.title, s.scope_key, s.page_from, s.page_to,
         left(btrim(regexp_replace(coalesce(substring(s.body from '##\s*الفكرة الرئيسية\s*' || E'\n' || '([^#]*)'), s.body), '[#*_>`\s-]+', ' ', 'g')), 160) as snippet,
         s.created_at, s.updated_at
  from public.book_summaries s
  where s.user_id = auth.uid()
    and (q is null or btrim(q) = ''
         or public.ar_norm(s.book_title || ' ' || s.subject_name || ' ' || s.chapter_title || ' ' || s.title || ' ' || s.body)
            like '%' || replace(replace(replace(public.ar_norm(btrim(q)), '\', '\\'), '%', '\%'), '_', '\_') || '%')
  order by s.updated_at desc
  limit least(greatest(coalesce(lim, 100), 1), 200)
$$;
revoke all on function public.list_my_summaries(text, int) from public, anon;
grant execute on function public.list_my_summaries(text, int) to authenticated;
