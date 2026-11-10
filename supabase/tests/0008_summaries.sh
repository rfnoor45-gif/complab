# Isolation tests for 0008 (run 0007_setup.sh and 0007_rls.sh first so the fixtures exist).
export PATH=/usr/lib/postgresql/16/bin:$PATH; PGT=${PGT:-/tmp/pgt}
P="psql -h $PGT -p 5433 -U postgres -d t -v ON_ERROR_STOP=1 -q"
$P -f "$(dirname "$0")/../migrations/0008_book_summaries.sql"; $P -f "$(dirname "$0")/../migrations/0008_book_summaries.sql" && echo idempotent-ok
$P -c "grant select, insert, update, delete on public.book_summaries to authenticated"
adm(){ psql -h $PGT -p 5433 -U postgres -d t -At -q -c "$1" 2>&1 | tail -1; }
q(){ psql -h $PGT -p 5433 -U postgres -d t -At -c "set role authenticated; select set_config('request.jwt.claim.sub','$1',false); $2" 2>&1 | tail -1; }
A=00000000-0000-0000-0000-00000000000a; B=00000000-0000-0000-0000-00000000000b
BK=b1111111-0000-0000-0000-000000000001
PASS=0; FAIL=0; t(){ if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "PASS $1  [$2]"; else FAIL=$((FAIL+1)); echo "FAIL $1  got [$2] want [$3]"; fi; }
adm "insert into public.book_summaries(user_id,book_id,chapter_index,chapter_title,body) values ('$A','$BK',0,'الفصل الأول','## الفكرة الرئيسية') on conflict do nothing"
t "A reads own summary" "$(q $A "select count(*) from public.book_summaries")" 1
t "B (same stage) cannot read A's summary" "$(q $B "select count(*) from public.book_summaries")" 0
t "client cannot insert a summary (service role only)" "$(q $A "insert into public.book_summaries(user_id,book_id,chapter_index,body) values ('$A','$BK',1,'x')" | grep -c 'row-level security')" 1
t "client cannot update a summary" "$(q $A "with u as (update public.book_summaries set body='hacked' returning 1) select count(*) from u")" 0
t "B cannot delete A's summary" "$(q $B "with d as (delete from public.book_summaries returning 1) select count(*) from d")" 0
t "service role upsert replaces (one row per chapter)" "$(adm "insert into public.book_summaries(user_id,book_id,chapter_index,body) values ('$A','$BK',0,'جديد') on conflict (user_id,book_id,chapter_index) do update set body=excluded.body; select count(*)||':'||max(body) from public.book_summaries where user_id='$A'")" "1:جديد"
t "A can delete own summary" "$(q $A "with d as (delete from public.book_summaries returning 1) select count(*) from d")" 1
echo "$PASS passed, $FAIL failed"; [ $FAIL = 0 ]
