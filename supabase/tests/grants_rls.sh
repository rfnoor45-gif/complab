# After full_chain.sh: what the web/Flutter client does through the Data API, as the API roles, with NO default privileges.
PGT=${PGT:-/tmp/pgt}; DB=${DB:-full_t}
adm(){ psql -h $PGT -p 5433 -U postgres -d $DB -At -q -c "$1" 2>&1 | tail -1; }
as(){ psql -h $PGT -p 5433 -U postgres -d $DB -At -q -c "select set_config('request.jwt.claim.sub','$2',false)" -c "set role $1" -c "$3" 2>&1 | tail -1; }
A=00000000-0000-0000-0000-0000000000aa; B=00000000-0000-0000-0000-0000000000bb
PASS=0; FAIL=0; t(){ if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "PASS $1"; else FAIL=$((FAIL+1)); echo "FAIL $1  got [$2] want [$3]"; fi; }
G=$(adm "select id from public.grades order by sort_order nulls last, id limit 1")
adm "insert into auth.users(id,email) values ('$A','a@t'),('$B','b@t') on conflict do nothing" >/dev/null
t "anon reads active grades" "$(as anon '' "select count(*)>0 from public.grades")" t
t "anon cannot read profiles" "$(as anon '' "select count(*) from public.profiles" | grep -c 'permission denied')" 1
t "student creates own profile row with stage (upsert)" "$(as authenticated $A "insert into public.profiles(id,grade_id) values ('$A','$G') on conflict (id) do update set grade_id=excluded.grade_id returning grade_id='$G'")" t
t "student cannot write another's profile" "$(as authenticated $A "insert into public.profiles(id) values ('$B')" | grep -c 'row-level security')" 1
C=$(as authenticated $A "insert into public.ai_conversations(user_id,mode,title) values ('$A','study','س') returning id")
t "student creates conversation" "$(echo $C | grep -c -- '-')" 1
t "student adds message" "$(as authenticated $A "insert into public.ai_messages(conversation_id,role,body) values ('$C','user','ما هو المعالج؟') returning role")" user
t "student lists own conversations with count" "$(as authenticated $A "select count(*) from public.ai_conversations where user_id='$A'")" 1
t "other student sees none of them" "$(as authenticated $B "select count(*) from public.ai_conversations")" 0
t "other student cannot read the messages" "$(as authenticated $B "select count(*) from public.ai_messages")" 0
t "student renames own conversation" "$(as authenticated $A "update public.ai_conversations set title='جديد' where id='$C' returning title")" جديد
t "other student cannot delete it" "$(as authenticated $B "with d as (delete from public.ai_conversations where id='$C' returning 1) select count(*) from d")" 0
t "books visible only for own stage" "$(as authenticated $A "select bool_and(grade_id='$G') from public.books")" t
t "student cannot write book_summaries directly" "$(as authenticated $A "insert into public.book_summaries(user_id,book_id,chapter_index,body) select '$A',id,0,'x' from public.books limit 1" | grep -c 'permission denied')" 1
t "student deletes own conversation" "$(as authenticated $A "with d as (delete from public.ai_conversations where id='$C' returning 1) select count(*) from d")" 1
L=$(adm "select id from public.lessons limit 1")
t "student saves own progress snapshot (upsert)" "$(as authenticated $A "insert into public.student_state(user_id,state) values ('$A','{\"xp\":40}') on conflict (user_id) do update set state=excluded.state returning (state->>'xp')")" 40
t "student cannot write another student's snapshot" "$(as authenticated $A "insert into public.student_state(user_id,state) values ('$B','{}')" | grep -c 'row-level security')" 1
t "other student cannot read the snapshot" "$(as authenticated $B "select count(*) from public.student_state")" 0
t "student saves lesson progress (upsert on user+lesson)" "$(as authenticated $A "insert into public.student_progress(user_id,lesson_id,completion_percent) values ('$A','$L',60) on conflict (user_id,lesson_id) do update set completion_percent=excluded.completion_percent returning completion_percent::int")" 60
t "other student cannot read lesson progress" "$(as authenticated $B "select count(*) from public.student_progress")" 0
t "oversized snapshot is refused" "$(as authenticated $A "update public.student_state set state=jsonb_build_object('x',repeat(md5(random()::text),40000)) where user_id='$A'" | grep -c 'student_state_size')" 1
t "service role reads everything" "$(as service_role '' "select count(*)>0 from public.document_chunks")" t
echo "grants_rls: $PASS passed, $FAIL failed"; [ $FAIL = 0 ]
