create extension if not exists pgcrypto;
create extension if not exists vector;

create type public.content_status as enum ('draft','in_review','approved','published','rejected');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  preferred_locale text not null default 'ar',
  created_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('student','content_editor','reviewer','admin')),
  primary key (user_id, role)
);

create table public.specialties (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_active boolean not null default true
);

create table public.grades (
  id uuid primary key default gen_random_uuid(),
  specialty_id uuid not null references public.specialties(id),
  name text not null,
  description text,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  grade_id uuid not null references public.grades(id) on delete cascade,
  name text not null,
  description text,
  sort_order int not null default 0,
  is_active boolean not null default true
);

create table public.books (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null,
  publisher text,
  edition text,
  publication_year int,
  private_storage_path text,
  rights_status text not null default 'unverified',
  ingestion_status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  title text not null,
  chapter_number int,
  sort_order int not null default 0
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  chapter_id uuid references public.chapters(id) on delete set null,
  title text not null,
  summary text,
  sort_order int not null default 0
);

create table public.lesson_versions (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  version int not null,
  status public.content_status not null default 'draft',
  content jsonb not null default '{}'::jsonb,
  source_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  approved_by uuid references auth.users(id),
  approved_at timestamptz,
  unique(lesson_id, version)
);

create table public.document_chunks (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  chapter_id uuid references public.chapters(id) on delete set null,
  page_start int,
  page_end int,
  chunk_text text not null,
  embedding vector(1536),
  metadata jsonb not null default '{}'::jsonb
);

create index document_chunks_subject_idx on public.document_chunks(subject_id, book_id);

create table public.lesson_assets (
  id uuid primary key default gen_random_uuid(),
  lesson_version_id uuid not null references public.lesson_versions(id) on delete cascade,
  asset_type text not null,
  private_storage_path text,
  metadata jsonb not null default '{}'::jsonb
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  lesson_version_id uuid not null references public.lesson_versions(id) on delete cascade,
  question_type text not null,
  prompt text not null,
  options jsonb not null default '[]'::jsonb,
  answer_key jsonb,
  explanation text
);

create table public.student_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  completion_percent numeric(5,2) not null default 0 check(completion_percent between 0 and 100),
  last_position jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  primary key(user_id, lesson_id)
);

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check(mode in ('study','visual','tech')),
  subject_id uuid references public.subjects(id),
  lesson_id uuid references public.lessons(id),
  created_at timestamptz not null default now()
);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  role text not null check(role in ('user','assistant')),
  body text not null,
  citations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table public.content_reviews (
  id uuid primary key default gen_random_uuid(),
  lesson_version_id uuid not null references public.lesson_versions(id) on delete cascade,
  reviewer_id uuid not null references auth.users(id),
  decision text not null check(decision in ('approved','rejected','changes_requested')),
  notes text,
  created_at timestamptz not null default now()
);

create or replace function public.has_role(role_name text)
returns boolean language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.user_roles where user_id=auth.uid() and role=role_name);
$$;

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.specialties enable row level security;
alter table public.grades enable row level security;
alter table public.subjects enable row level security;
alter table public.books enable row level security;
alter table public.chapters enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_versions enable row level security;
alter table public.document_chunks enable row level security;
alter table public.lesson_assets enable row level security;
alter table public.questions enable row level security;
alter table public.student_progress enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.content_reviews enable row level security;

create policy profile_self_read on public.profiles for select using(id=auth.uid());
create policy profile_self_insert on public.profiles for insert with check(id=auth.uid());
create policy profile_self_update on public.profiles for update using(id=auth.uid()) with check(id=auth.uid());

create policy active_specialties_read on public.specialties for select using(is_active);
create policy active_grades_read on public.grades for select using(is_active);
create policy active_subjects_read on public.subjects for select using(is_active);

create policy lessons_published_read on public.lessons for select using(
  exists(select 1 from public.lesson_versions v where v.lesson_id=lessons.id and v.status='published')
  or public.has_role('content_editor') or public.has_role('reviewer') or public.has_role('admin')
);
create policy lesson_versions_read on public.lesson_versions for select using(
  status='published' or public.has_role('content_editor') or public.has_role('reviewer') or public.has_role('admin')
);
create policy books_staff_read on public.books for select using(
  public.has_role('content_editor') or public.has_role('reviewer') or public.has_role('admin')
);
create policy chapters_staff_read on public.chapters for select using(
  public.has_role('content_editor') or public.has_role('reviewer') or public.has_role('admin')
);
create policy chunks_staff_read on public.document_chunks for select using(
  public.has_role('content_editor') or public.has_role('reviewer') or public.has_role('admin')
);
create policy assets_published_read on public.lesson_assets for select using(
  exists(select 1 from public.lesson_versions v where v.id=lesson_version_id and v.status='published')
  or public.has_role('content_editor') or public.has_role('reviewer') or public.has_role('admin')
);
create policy questions_published_read on public.questions for select using(
  exists(select 1 from public.lesson_versions v where v.id=lesson_version_id and v.status='published')
);

create policy progress_self_all on public.student_progress for all
using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy conversations_self_all on public.ai_conversations for all
using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy messages_self_all on public.ai_messages for all
using(exists(select 1 from public.ai_conversations c where c.id=conversation_id and c.user_id=auth.uid()))
with check(exists(select 1 from public.ai_conversations c where c.id=conversation_id and c.user_id=auth.uid()));
create policy reviews_staff_read on public.content_reviews for select using(
  public.has_role('reviewer') or public.has_role('admin')
);
-- Staff write policies and publication RPCs must be added only after role provisioning is configured.
-- Never put service-role credentials in the client.
