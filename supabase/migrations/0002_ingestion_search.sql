-- 0002: ingestion metadata, Arabic-aware search, quiz attempts.
-- Applies on top of 0001_schema.sql without dropping or renaming anything.

create extension if not exists pg_trgm;

-- ---------- Arabic text normalisation (immutable, usable in generated columns) ----------
create or replace function public.ar_normalize(t text)
returns text language sql immutable parallel safe as $$
  select translate(
    regexp_replace(coalesce(t,''), '[ً-ٰٟـ‎‏‪-‮]', '', 'g'),
    'أإآٱىةی',
    'اااايهي'
  );
$$;

-- Normalised text with the definite article stripped from word starts, so
-- "الذاكرة" and "ذاكرة" match each other.
create or replace function public.ar_search_text(t text)
returns text language sql immutable parallel safe as $$
  select regexp_replace(public.ar_normalize(t), '(^|[^ء-ي])ال(?=[ء-ي]{2})', '\1', 'g');
$$;

-- ---------- ingestion metadata ----------
alter table public.books
  add column if not exists slug text,
  add column if not exists total_pages int,
  add column if not exists page_offset int,            -- pdf_page - printed_page
  add column if not exists source_sha256 text,
  add column if not exists extraction_method text,     -- e.g. 'tesseract-ara+eng'
  add column if not exists extraction_notes text;
create unique index if not exists books_slug_uidx on public.books(slug);

alter table public.chapters
  add column if not exists page_start int,             -- printed page labels
  add column if not exists page_end int;
create unique index if not exists chapters_book_sort_uidx on public.chapters(book_id, sort_order);

alter table public.lessons
  add column if not exists slug text,
  add column if not exists section_number text,
  add column if not exists source_book_id uuid references public.books(id) on delete set null,
  add column if not exists source_page_start int,
  add column if not exists source_page_end int;
create unique index if not exists lessons_subject_slug_uidx on public.lessons(subject_id, slug);

alter table public.document_chunks
  add column if not exists lesson_id uuid references public.lessons(id) on delete set null,
  add column if not exists chunk_index int,
  add column if not exists pdf_page_start int,
  add column if not exists pdf_page_end int,
  add column if not exists section_title text,
  add column if not exists ocr_confidence text not null default 'unreviewed'
    check (ocr_confidence in ('unreviewed','spot_checked','reviewed')),
  add column if not exists fts tsvector
    generated always as (to_tsvector('simple', public.ar_search_text(chunk_text))) stored;
create unique index if not exists document_chunks_book_idx_uidx on public.document_chunks(book_id, chunk_index);
create index if not exists document_chunks_fts_idx on public.document_chunks using gin(fts);
create index if not exists document_chunks_lesson_idx on public.document_chunks(lesson_id);

-- ---------- scoped retrieval for the assistant (service role only) ----------
-- Scope = one subject (and therefore one grade). The edge function resolves the
-- student's chosen subject; the client never queries chunks directly (RLS: staff only).
create or replace function public.search_chunks(p_subject_id uuid, p_query text, p_limit int default 6)
returns table(
  chunk_id uuid, book_id uuid, book_title text, chapter_id uuid, chapter_title text,
  chapter_number int, section_title text, page_start int, page_end int,
  chunk_text text, score real)
language plpgsql stable security definer set search_path = public as $$
declare q tsquery; expr text;
begin
  select string_agg(w || ':*', ' | ') into expr
  from (
    select distinct w from regexp_split_to_table(public.ar_search_text(p_query), '[^ء-يa-zA-Z0-9]+') as w
    where length(w) >= 3
      and w not in ('هذا','هذه','ذلك','التي','الذي','الذين','عن','على','الي','الى','ماذا','لماذا','كيف','متي','اين','هل','ما','هو','هي','يكون','تكون','عند','بين','كل','اي','او','ان','لا','مع')
  ) s;
  if expr is null then return; end if;
  q := to_tsquery('simple', expr);
  return query
    select c.id, c.book_id, b.title, c.chapter_id, ch.title, ch.chapter_number, c.section_title,
           c.page_start, c.page_end, c.chunk_text,
           ts_rank_cd(c.fts, q)::real
    from document_chunks c
    join books b on b.id = c.book_id
    left join chapters ch on ch.id = c.chapter_id
    where c.subject_id = p_subject_id and c.fts @@ q
    order by ts_rank_cd(c.fts, q) desc, c.chunk_index
    limit greatest(1, least(p_limit, 12));
end $$;
revoke all on function public.search_chunks(uuid, text, int) from public, anon, authenticated;
grant execute on function public.search_chunks(uuid, text, int) to service_role;

-- ---------- quiz attempts ----------
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  question_id uuid not null references public.questions(id) on delete cascade,
  selected jsonb not null,
  is_correct boolean not null,
  created_at timestamptz not null default now()
);
create index if not exists quiz_attempts_user_idx on public.quiz_attempts(user_id, created_at desc);
alter table public.quiz_attempts enable row level security;
drop policy if exists quiz_attempts_self_all on public.quiz_attempts;
create policy quiz_attempts_self_all on public.quiz_attempts for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
