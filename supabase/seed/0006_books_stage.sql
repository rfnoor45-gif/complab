-- Links every seeded book to its stage through its subject (books.grade_id was added by 0007 and is otherwise set only by
-- tools/ingest_book.py upload --grade-id). Without it RLS (books_my_stage_read) shows a student no book at all.
-- Idempotent: only rows still without a stage are touched; a stage set by the ingest tool is never overwritten.
update public.books b set grade_id = s.grade_id
from public.subjects s
where b.subject_id = s.id and b.grade_id is null and s.grade_id is not null;
