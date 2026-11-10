-- 0011: explicit Data API grants.
-- Since 30 Oct 2026 Supabase no longer grants anon / authenticated / service_role on new public tables automatically
-- (https://supabase.com/changelog/45329). Without these grants every API call fails with 42501 "permission denied",
-- even where an RLS policy would allow it. RLS stays enabled on every table and still decides WHICH rows a role sees;
-- these grants only allow the role to reach the table at all. Idempotent: GRANT on an existing privilege is a no-op.

-- catalogue (published content is readable before sign-in; the RLS policies only return active / published rows)
grant select on public.specialties, public.grades, public.subjects, public.chapters, public.lessons,
                public.lesson_versions, public.lesson_assets, public.questions
  to anon, authenticated;

-- read-only for a signed-in student; RLS limits it to the student's own stage / own rows
grant select on public.books, public.book_pages, public.book_outline, public.document_chunks,
                public.reserved_usernames, public.user_roles, public.content_reviews
  to authenticated;

-- the student's own data (RLS: user_id = auth.uid())
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.ai_conversations, public.ai_messages,
                                        public.student_progress, public.quiz_attempts
  to authenticated;
grant select, delete on public.book_summaries to authenticated;   -- written only by the Edge Function (service role)

-- the Edge Function and tools/ingest_book.py (service role, server side only; bypasses RLS by design)
grant select, insert, update, delete on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role, authenticated;
