-- 0005: what the student app needs on top of 0001/0002. Nothing is dropped or renamed.

-- Student's own grade, used to scope the study assistant (and later the home screen).
alter table public.profiles add column if not exists grade_id uuid references public.grades(id) on delete set null;

-- Chapters become readable to everyone only when they contain at least one published lesson.
drop policy if exists chapters_published_read on public.chapters;
create policy chapters_published_read on public.chapters for select using (
  exists (
    select 1 from public.lessons l
    join public.lesson_versions v on v.lesson_id = l.id and v.status = 'published'
    where l.chapter_id = chapters.id
  )
);

-- Book titles/pages for citations. Only these columns are exposed; private_storage_path,
-- rights_status and extraction notes stay staff-only in public.books.
create or replace view public.published_books as
  select b.id, b.subject_id, b.title, b.slug, b.page_offset, b.edition
  from public.books b
  where exists (
    select 1 from public.lessons l
    join public.lesson_versions v on v.lesson_id = l.id and v.status = 'published'
    where l.source_book_id = b.id
  );
grant select on public.published_books to anon, authenticated;

-- Students may record quiz attempts for published questions only (policy from 0002 covers ownership).
-- Progress rows are written by the app with upsert(user_id, lesson_id); the policy from 0001 covers it.
create index if not exists student_progress_user_idx on public.student_progress(user_id, updated_at desc);
