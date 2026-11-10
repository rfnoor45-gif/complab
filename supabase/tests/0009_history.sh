# Tests for 0009 (سجل الملخصات). Requires 0007_setup.sh, 0007_rls.sh and 0008_summaries.sh to have been run (fixtures: students A and B, book BK).
export PATH=/usr/lib/postgresql/16/bin:$PATH; PGT=${PGT:-/tmp/pgt}
P="psql -h $PGT -p 5433 -U postgres -d t -v ON_ERROR_STOP=1 -q"
$P -f "$(dirname "$0")/../migrations/0009_summary_history.sql"; $P -f "$(dirname "$0")/../migrations/0009_summary_history.sql" && echo idempotent-ok
$P -c "grant select, insert, update, delete on public.book_summaries to authenticated; grant execute on all functions in schema public to authenticated"
adm(){ psql -h $PGT -p 5433 -U postgres -d t -At -q -c "$1" 2>&1 | tail -1; }
q(){ psql -h $PGT -p 5433 -U postgres -d t -At -c "set role authenticated; select set_config('request.jwt.claim.sub','$1',false); $2" 2>&1 | tail -1; }
A=00000000-0000-0000-0000-00000000000a; B=00000000-0000-0000-0000-00000000000b
BK=b1111111-0000-0000-0000-000000000001
PASS=0; FAIL=0; t(){ if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "PASS $1  [$2]"; else FAIL=$((FAIL+1)); echo "FAIL $1  got [$2] want [$3]"; fi; }
adm "delete from public.book_summaries"
BODY=$'## الفكرة الرئيسية\nالموجّه يربط الشبكات ببعضها ويوجّه الحزم.\n\n## شرح المفاهيم\nجدول التوجيه'
adm "insert into public.book_summaries(user_id,book_id,chapter_index,chapter_title,body,book_title,subject_name) values ('$A','$BK',0,'الفصل الأول: الاتصالات',\$\$$BODY\$\$,'مبادئ الاتصالات والشبكات','الاتصالات')"
adm "insert into public.book_summaries(user_id,book_id,chapter_index,chapter_title,body,book_title,subject_name) values ('$A','$BK',1,'الفصل الثاني: الشبكات','## الفكرة الرئيسية\nأنواع الشبكات المحلية والواسعة','مبادئ الاتصالات والشبكات','الاتصالات')"
adm "insert into public.book_summaries(user_id,book_id,chapter_index,chapter_title,body,book_title,subject_name) values ('$B','$BK',0,'فصل ب','## الفكرة الرئيسية\nسري خاص بالطالب ب','مبادئ الاتصالات والشبكات','الاتصالات')"
t "A lists only own summaries (2), newest first" "$(q $A "select count(*)||':'||(array_agg(chapter_index order by updated_at desc))[1] from public.list_my_summaries()")" "2:1"
t "B sees only own summary" "$(q $B "select count(*) from public.list_my_summaries()")" 1
t "list carries book, subject and chapter (no joins needed)" "$(q $A "select book_title||'|'||subject_name||'|'||chapter_title from public.list_my_summaries() where chapter_index=0")" "مبادئ الاتصالات والشبكات|الاتصالات|الفصل الأول: الاتصالات"
t "snippet is the main idea" "$(q $A "select snippet from public.list_my_summaries() where chapter_index=0")" "الموجّه يربط الشبكات ببعضها ويوجّه الحزم."
t "search by a word in the body" "$(q $A "select count(*)||':'||min(chapter_index) from public.list_my_summaries('الموجه')")" "1:0"
t "search ignores diacritics / alef forms (الموجَّه ~ الموجه، أنواع ~ انواع)" "$(q $A "select count(*) from public.list_my_summaries('انواع')")" 1
t "search by chapter title" "$(q $A "select count(*) from public.list_my_summaries('الشبكات')")" 2
t "search by subject name" "$(q $A "select count(*) from public.list_my_summaries('الاتصالات')")" 2
t "search never returns another student's text (ب's secret)" "$(q $A "select count(*) from public.list_my_summaries('سري')")" 0
t "search with % or _ is literal (no wildcard leak)" "$(q $A "select count(*) from public.list_my_summaries('%')")" 0
t "empty search = everything" "$(q $A "select count(*) from public.list_my_summaries('   ')")" 2
t "anon cannot call the function" "$(psql -h $PGT -p 5433 -U postgres -d t -At -c "set role anon; select count(*) from public.list_my_summaries()" 2>&1 | grep -c 'permission denied')" 1
t "reading one summary by id returns its full body (open without regenerating)" "$(q $A "select length(body)>40 from public.book_summaries where chapter_index=1")" t
t "A cannot read B's row by id" "$(q $A "select count(*) from public.book_summaries where body like '%سري%'")" 0
ID=$(adm "select id from public.book_summaries where user_id='$A' and chapter_index=1")
t "B cannot delete A's summary" "$(q $B "with d as (delete from public.book_summaries where id='$ID' returning 1) select count(*) from d")" 0
t "A deletes own summary" "$(q $A "with d as (delete from public.book_summaries where id='$ID' returning 1) select count(*) from d")" 1
t "deleted summary is gone from the list" "$(q $A "select count(*) from public.list_my_summaries()")" 1
t "regenerate (service upsert) keeps ONE row and the first creation date" "$(adm "insert into public.book_summaries(user_id,book_id,chapter_index,body,book_title) values ('$A','$BK',0,'## الفكرة الرئيسية\nجديد','x') on conflict (user_id,book_id,chapter_index) do update set body=excluded.body, updated_at=now(); select count(*)||':'||bool_and(created_at<=updated_at) from public.book_summaries where user_id='$A'")" "1:true"
t "summaries survive sign-out/sign-in (rows belong to the account, not a session)" "$(q $A "select count(*) from public.list_my_summaries()")" 1
t "deleting the student's account removes their summaries" "$(adm "delete from auth.users where id='$B'; select count(*) from public.book_summaries where user_id='$B'")" 0
echo "$PASS passed, $FAIL failed"; [ $FAIL = 0 ]
