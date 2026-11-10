#!/usr/bin/env bash
# Sets up / updates the «مختبر الحاسوب» database: every migration 0001..0012 once, in order, then the seeds.
#
#   DATABASE_URL='postgresql://postgres.<ref>:<db-password>@aws-0-<region>.pooler.supabase.com:5432/postgres' ./load_seed.sh
#   (Supabase > Connect > "Session pooler" connection string; the database password is NOT the publishable key)
#
#   --dry-run   only lists what would be applied, changes nothing
#   --no-seed   migrations only
#
# Applied migrations are recorded in complab_admin.applied_migrations (a private schema, not exposed by the Data API), so the
# script can be re-run safely after an update: it applies only what is new. A database prepared by the older version of this
# script (no record table) is recognised by the objects each migration creates and is NOT re-applied.
# Seeds are idempotent upserts and are re-run every time (pass --no-seed to skip them).
set -euo pipefail
: "${DATABASE_URL:?set DATABASE_URL (Supabase > Connect > Session pooler)}"
DRY=0; SEED=1
for a in "$@"; do case "$a" in --dry-run) DRY=1;; --no-seed) SEED=0;; *) echo "unknown option $a"; exit 2;; esac; done
cd "$(dirname "$0")"
FILTER=${COMPLAB_SQL_FILTER:-cat}   # test-only hook (tests/full_chain.sh); leave unset for a real project
PSQL=(psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -q)
q() { psql "$DATABASE_URL" -Atqc "$1"; }
run() { echo ">> $1"; [ $DRY = 1 ] && return 0; $FILTER "$1" | "${PSQL[@]}"; }

[ $DRY = 1 ] || "${PSQL[@]}" -c "create schema if not exists complab_admin; revoke all on schema complab_admin from public;
  create table if not exists complab_admin.applied_migrations(name text primary key, applied_at timestamptz not null default now());"
recorded() { [ "$(q "select (to_regclass('complab_admin.applied_migrations') is not null) and exists(select 1 from complab_admin.applied_migrations where name='$1')" 2>/dev/null)" = t ]; }
record() { [ $DRY = 1 ] || q "insert into complab_admin.applied_migrations(name) values ('$1') on conflict do nothing" >/dev/null; }
col() { echo "select exists(select 1 from information_schema.columns where table_schema='public' and table_name='$1' and column_name='$2')"; }
# what an already-applied migration left behind (for databases set up before the record table existed)
probe() {
  case "$1" in
    0001_*) q "select to_regclass('public.profiles') is not null";;
    0002_*) q "select to_regclass('public.quiz_attempts') is not null";;
    0005_*) q "$(col profiles grade_id)";;
    0006_*) q "$(col profiles username)";;
    0007_*) q "select to_regclass('public.book_pages') is not null";;
    0008_*) q "select to_regclass('public.book_summaries') is not null";;
    0009_*) q "$(col book_summaries book_title)";;
    0010_*) q "$(col book_summaries scope_key)";;
    0012_*) q "select to_regclass('public.student_state') is not null";;
    *) echo f;;
  esac
}

for f in migrations/[0-9][0-9][0-9][0-9]_*.sql; do
  n=$(basename "$f" .sql)
  if recorded "$n"; then echo "   $n (already applied)"; continue; fi
  if [ "$(probe "$n")" = t ]; then echo "   $n (found in the database, recorded)"; record "$n"; continue; fi
  run "$f"; record "$n"
done
# 0011 (grants) is re-applied every time: harmless, and it covers tables added later by hand
[ $DRY = 1 ] || { echo ">> migrations/0011_api_grants.sql (re-applied)"; $FILTER migrations/0011_api_grants.sql | "${PSQL[@]}"; }

if [ $SEED = 1 ]; then
  run seed/0003_curriculum.sql
  for f in seed/0004_book_*.sql; do run "$f"; done
  run seed/0005_questions.sql
  run seed/0006_books_stage.sql
  for f in seed/0007_book_pages_*.sql; do run "$f"; done   # full page text + outline of every book (whole-book answers, summaries)
fi
echo "done$([ $DRY = 1 ] && echo ' (dry run: nothing was changed)')"
