-- 0007: (A) real chat history per student, (B) profile photos, (C) books for the in-app reader. Additive only: nothing is dropped, renamed or rewritten.

-- ===================== A. chat history =====================
alter table public.ai_conversations add column if not exists title      text;
alter table public.ai_conversations add column if not exists updated_at timestamptz not null default now();
alter table public.ai_conversations add column if not exists scope      jsonb;            -- {slug,label} for the study assistant, {id,label} (lab model) for the lab assistant
alter table public.ai_messages      add column if not exists meta       jsonb not null default '{}'::jsonb;   -- basis (book/other_book/external/general), label, sources[]
create index if not exists ai_conv_user_mode_idx on public.ai_conversations (user_id, mode, updated_at desc);
create index if not exists ai_msg_conv_idx       on public.ai_messages (conversation_id, created_at);

-- A new message bumps its conversation to the top of the history list, whoever wrote it (client or Edge Function).
create or replace function public.ai_touch_conversation() returns trigger language plpgsql as $$
begin update public.ai_conversations set updated_at = now() where id = new.conversation_id; return new; end $$;
drop trigger if exists ai_msg_touch on public.ai_messages;
create trigger ai_msg_touch after insert on public.ai_messages for each row execute function public.ai_touch_conversation();
-- RLS is unchanged and already correct (0001): conversations_self_all / messages_self_all -> a student sees, continues and deletes ONLY their own chats.
-- Deleting a conversation cascades to its messages (on delete cascade in 0001).

-- ===================== B. profile photo =====================
-- avatar_key keeps holding either a built-in key ("a3") or, for an uploaded photo, "photo:<uid>/<file>".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 524288, array['image/webp','image/jpeg','image/png'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
-- Each student reads / writes / deletes only objects under their own folder "<uid>/…".
drop policy if exists avatars_own_select on storage.objects; drop policy if exists avatars_own_insert on storage.objects;
drop policy if exists avatars_own_update on storage.objects; drop policy if exists avatars_own_delete on storage.objects;
create policy avatars_own_select on storage.objects for select to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_own_insert on storage.objects for insert to authenticated with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_own_update on storage.objects for update to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy avatars_own_delete on storage.objects for delete to authenticated using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Point the profile at an uploaded photo (path must be inside the caller's own folder) or clear it (null / '' -> back to a built-in avatar).
-- Name, username, grade, XP and progress are untouched by construction (only avatar_key is written).
create or replace function public.set_avatar(p_path text, p_fallback_key text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); key text;
begin
  if uid is null then return jsonb_build_object('ok', false, 'error', 'not_authenticated'); end if;
  if p_path is null or btrim(p_path) = '' then
    key := nullif(left(coalesce(p_fallback_key, ''), 80), '');
  else
    if split_part(p_path, '/', 1) <> uid::text or char_length(p_path) > 120 or p_path ~ '\.\.' then return jsonb_build_object('ok', false, 'error', 'invalid_path'); end if;
    key := 'photo:' || p_path;
  end if;
  update public.profiles set avatar_key = key where id = uid;
  if not found then insert into public.profiles (id, avatar_key) values (uid, key); end if;
  return jsonb_build_object('ok', true, 'avatar_key', key);
end $$;
revoke all on function public.set_avatar(text, text) from public, anon;
grant execute on function public.set_avatar(text, text) to authenticated;

-- ===================== C. books (reader + index) =====================
-- Extends the existing books table (0001/0005) so the same rows serve the assistant's citations and the in-app reader.
alter table public.books add column if not exists grade_id     uuid references public.grades(id);
alter table public.books add column if not exists sha256       text;            -- content hash: the same PDF is never registered twice
alter table public.books add column if not exists fingerprint  text;            -- hash of the normalised first pages text: catches re-scans / re-exports of the same book
alter table public.books add column if not exists page_count   int;
alter table public.books add column if not exists indexed_pages int not null default 0;   -- pages whose text has been extracted (OCR included); the app never claims more than this
alter table public.books add column if not exists cover_path   text;
alter table public.books add column if not exists detected     jsonb;           -- what the ingest tool recognised (title/stage/grade/subject) and with what confidence
alter table public.books add column if not exists is_active    boolean not null default true;
create unique index if not exists books_sha256_uq on public.books (sha256) where sha256 is not null;
create unique index if not exists books_fingerprint_uq on public.books (fingerprint) where fingerprint is not null;

create table if not exists public.book_pages (
  book_id    uuid not null references public.books(id) on delete cascade,
  page_no    int  not null,                    -- printed page number (the number the student sees on the page and that citations use)
  pdf_page   int  not null,                    -- physical page in the PDF
  body       text not null default '',         -- extracted text (selectable PDF text, or OCR when the page is a scan)
  source     text not null default 'text' check (source in ('text','ocr','mixed')),
  image_path text,                             -- storage path of the page image (bucket "books")
  has_figure boolean not null default false,
  primary key (book_id, page_no)
);
create index if not exists book_pages_body_idx on public.book_pages using gin (to_tsvector('simple', body));

create table if not exists public.book_outline (  -- chapters / lessons / topics with page ranges, for "jump to chapter"
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  level int not null check (level between 1 and 3),
  title text not null,
  page_start int not null, page_end int,
  sort_order int not null default 0
);
create index if not exists book_outline_book_idx on public.book_outline (book_id, sort_order);

alter table public.book_pages enable row level security;
alter table public.book_outline enable row level security;

-- A student can read the books of the stage saved on THEIR profile and nothing else (changing the stage in the profile changes the shelf, progress is untouched).
create or replace function public.my_grade() returns uuid language sql stable security definer set search_path = public as $$ select grade_id from public.profiles where id = auth.uid() $$;
revoke all on function public.my_grade() from public, anon; grant execute on function public.my_grade() to authenticated;

drop policy if exists books_my_stage_read on public.books;
create policy books_my_stage_read on public.books for select to authenticated using (is_active and grade_id is not null and grade_id = public.my_grade());
drop policy if exists book_pages_my_stage_read on public.book_pages;
create policy book_pages_my_stage_read on public.book_pages for select to authenticated using (exists (select 1 from public.books b where b.id = book_pages.book_id and b.is_active and b.grade_id = public.my_grade()));
drop policy if exists book_outline_my_stage_read on public.book_outline;
create policy book_outline_my_stage_read on public.book_outline for select to authenticated using (exists (select 1 from public.books b where b.id = book_outline.book_id and b.is_active and b.grade_id = public.my_grade()));
-- writes: only the service role (ingest tool); no client policy exists.

insert into storage.buckets (id, name, public) values ('books', 'books', false) on conflict (id) do nothing;
drop policy if exists books_files_my_stage_read on storage.objects;
create policy books_files_my_stage_read on storage.objects for select to authenticated using (
  bucket_id = 'books' and exists (select 1 from public.books b where b.id::text = (storage.foldername(name))[1] and b.is_active and b.grade_id = public.my_grade()));

-- Search inside ONE book (the reader's search box): page number + a short snippet, ranked, own stage only (RLS applies).
create or replace function public.search_book(p_book uuid, p_query text, p_limit int default 30) returns table(page_no int, snippet text, rank real)
language sql stable set search_path = public as $$
  select bp.page_no,
         ts_headline('simple', bp.body, plainto_tsquery('simple', p_query), 'MaxWords=24, MinWords=10, ShortWord=2'),
         ts_rank(to_tsvector('simple', bp.body), plainto_tsquery('simple', p_query))
  from public.book_pages bp
  where bp.book_id = p_book and to_tsvector('simple', bp.body) @@ plainto_tsquery('simple', p_query)
  order by 3 desc, 1 limit least(coalesce(p_limit, 30), 60) $$;
grant execute on function public.search_book(uuid, text, int) to authenticated;
