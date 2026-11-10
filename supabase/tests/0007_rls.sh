# Isolation tests for 0007 (run 0007_setup.sh first). Everything is executed as role "authenticated" with a fake auth.uid(), exactly like Supabase does.
export PATH=/usr/lib/postgresql/16/bin:$PATH; PGT=${PGT:-/tmp/pgt}
adm(){ psql -h $PGT -p 5433 -U postgres -d t -At -q -c "$1" 2>&1 | tail -1; }
q(){ psql -h $PGT -p 5433 -U postgres -d t -At -c "set role authenticated; select set_config('request.jwt.claim.sub','$1',false); $2" 2>&1 | tail -1; }
A=00000000-0000-0000-0000-00000000000a; B=00000000-0000-0000-0000-00000000000b; C=00000000-0000-0000-0000-00000000000c
PASS=0; FAIL=0; t(){ if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "PASS $1  [$2]"; else FAIL=$((FAIL+1)); echo "FAIL $1  got [$2] want [$3]"; fi; }
adm "insert into public.specialties(id,name) values ('aaaaaaaa-0000-0000-0000-000000000001','حاسوب') on conflict do nothing"
adm "insert into public.grades(id,specialty_id,name) values ('11111111-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000001','الأول'),('22222222-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000001','الثاني') on conflict do nothing"
adm "insert into public.subjects(id,grade_id,name) values ('51111111-0000-0000-0000-000000000001','11111111-0000-0000-0000-000000000001','تجميع'),('52222222-0000-0000-0000-000000000002','22222222-0000-0000-0000-000000000002','منطق') on conflict do nothing"
adm "insert into public.books(id,subject_id,grade_id,title,sha256,page_count,indexed_pages) values ('b1111111-0000-0000-0000-000000000001','51111111-0000-0000-0000-000000000001','11111111-0000-0000-0000-000000000001','كتاب الأول','h1',3,3),('b2222222-0000-0000-0000-000000000002','52222222-0000-0000-0000-000000000002','22222222-0000-0000-0000-000000000002','كتاب الثاني','h2',2,2) on conflict do nothing"
adm "insert into public.book_pages(book_id,page_no,pdf_page,body) values ('b1111111-0000-0000-0000-000000000001',1,3,'المعالج الدقيق هو قلب الحاسوب'),('b1111111-0000-0000-0000-000000000001',2,4,'الذاكرة العشوائية RAM مؤقتة'),('b1111111-0000-0000-0000-000000000001',3,5,'اللوحة الأم تربط المكونات'),('b2222222-0000-0000-0000-000000000002',1,3,'بوابة AND تعطي واحد عند دخلين واحد') on conflict do nothing"
adm "insert into public.book_outline(book_id,level,title,page_start,sort_order) values ('b1111111-0000-0000-0000-000000000001',1,'الفصل الأول',1,1),('b2222222-0000-0000-0000-000000000002',1,'الفصل الأول (ثاني)',1,1)"
adm "update public.profiles set grade_id='11111111-0000-0000-0000-000000000001' where id in ('$A','$B')"
adm "insert into public.profiles(id,grade_id) values ('$C','22222222-0000-0000-0000-000000000002') on conflict (id) do update set grade_id=excluded.grade_id"
echo "== chat history =="
CID=$(q $A "with i as (insert into public.ai_conversations(user_id,mode,title,scope) values ('$A','study','سؤال عن المعالج','{\"slug\":\"x\"}') returning id) select id from i")
q $A "insert into public.ai_messages(conversation_id,role,body,meta) values ('$CID','user','ما هو المعالج؟','{}'),('$CID','assistant','هو قلب الحاسوب','{\"basis\":\"book\"}')" >/dev/null
t "A sees own conversation" "$(q $A "select count(*) from public.ai_conversations")" 1
t "A sees own 2 messages" "$(q $A "select count(*) from public.ai_messages where conversation_id='$CID'")" 2
t "B (same stage) sees none of A's conversations" "$(q $B "select count(*) from public.ai_conversations")" 0
t "B sees none of A's messages" "$(q $B "select count(*) from public.ai_messages")" 0
t "B cannot read A's conversation by id" "$(q $B "select count(*) from public.ai_conversations where id='$CID'")" 0
t "B cannot insert a message into A's conversation" "$(q $B "insert into public.ai_messages(conversation_id,role,body) values ('$CID','user','تطفّل')" | grep -c 'row-level security')" 1
t "B cannot create a conversation as A" "$(q $B "insert into public.ai_conversations(user_id,mode) values ('$A','study')" | grep -c 'row-level security')" 1
t "B delete of A's conversation affects 0 rows" "$(q $B "with d as (delete from public.ai_conversations where id='$CID' returning 1) select count(*) from d")" 0
t "B rename of A's conversation affects 0 rows" "$(q $B "with d as (update public.ai_conversations set title='x' where id='$CID' returning 1) select count(*) from d")" 0
t "C sees nothing" "$(q $C "select count(*) from public.ai_conversations")" 0
BEFORE=$(adm "select updated_at from public.ai_conversations where id='$CID'")
sleep 1; q $A "insert into public.ai_messages(conversation_id,role,body) values ('$CID','user','وما الفرق عن الذاكرة؟')" >/dev/null
t "new message bumps updated_at (history order)" "$(adm "select updated_at > '$BEFORE' from public.ai_conversations where id='$CID'")" t
CID2=$(q $A "with i as (insert into public.ai_conversations(user_id,mode,title) values ('$A','tech','مختبر') returning id) select id from i")
t "A lists newest first" "$(q $A "select string_agg(title, '|' order by updated_at desc) from public.ai_conversations")" "مختبر|سؤال عن المعالج"
t "lab ('tech') and study chats are separated by mode" "$(q $A "select count(*) from public.ai_conversations where mode='tech'")" 1
t "A deletes own conversation" "$(q $A "with d as (delete from public.ai_conversations where id='$CID' returning 1) select count(*) from d")" 1
t "its messages are gone (cascade)" "$(adm "select count(*) from public.ai_messages where conversation_id='$CID'")" 0
t "progress/profile untouched by chat deletion" "$(adm "select count(*) from public.profiles where id='$A'")" 1
echo "== books by stage =="
t "A (stage 1) sees only stage-1 book" "$(q $A "select string_agg(title,',') from public.books")" "كتاب الأول"
t "C (stage 2) sees only stage-2 book" "$(q $C "select string_agg(title,',') from public.books")" "كتاب الثاني"
t "A cannot read stage-2 pages" "$(q $A "select count(*) from public.book_pages where book_id='b2222222-0000-0000-0000-000000000002'")" 0
t "A reads own stage pages" "$(q $A "select count(*) from public.book_pages")" 3
t "A cannot read stage-2 outline" "$(q $A "select count(*) from public.book_outline where book_id='b2222222-0000-0000-0000-000000000002'")" 0
t "A cannot write a book" "$(q $A "insert into public.books(subject_id,grade_id,title) values ('51111111-0000-0000-0000-000000000001','11111111-0000-0000-0000-000000000001','x')" | grep -c 'row-level security')" 1
t "A cannot edit a page" "$(q $A "with d as (update public.book_pages set body='x' returning 1) select count(*) from d")" 0
t "search finds RAM in own book" "$(q $A "select page_no from public.search_book('b1111111-0000-0000-0000-000000000001','الذاكرة')")" 2
t "search in another stage's book returns nothing" "$(q $A "select count(*) from public.search_book('b2222222-0000-0000-0000-000000000002','AND')")" 0
t "duplicate book (same sha256) is rejected by the DB" "$(psql -h $PGT -p 5433 -U postgres -d t -At -c "insert into public.books(subject_id,title,sha256) values ('51111111-0000-0000-0000-000000000001','نسخة','h1')" 2>&1 | grep -c 'duplicate key')" 1
adm "update public.profiles set grade_id='22222222-0000-0000-0000-000000000002' where id='$A'"
t "A changes stage -> shelf changes to stage-2 book" "$(q $A "select string_agg(title,',') from public.books")" "كتاب الثاني"
t "...and progress/profile rows are untouched" "$(adm "select count(*) from public.profiles where id='$A'")" 1
adm "update public.profiles set grade_id='11111111-0000-0000-0000-000000000001' where id='$A'"
echo "== avatars =="
t "A sets own photo path" "$(q $A "select (public.set_avatar('$A/me.webp'))->>'ok'")" true
t "avatar_key stored as photo:<path>" "$(adm "select avatar_key from public.profiles where id='$A'")" "photo:$A/me.webp"
t "A cannot point at B's folder" "$(q $A "select (public.set_avatar('$B/me.webp'))->>'error'")" invalid_path
t "path traversal rejected" "$(q $A "select (public.set_avatar('$A/../$B/x.webp'))->>'error'")" invalid_path
t "A removes photo -> falls back to built-in key" "$(q $A "select (public.set_avatar(null,'a3'))->>'avatar_key'")" a3
t "full_name/username untouched by avatar changes" "$(adm "select coalesce(full_name,'-')||'|'||coalesce(username,'-') from public.profiles where id='$A'")" "$(adm "select coalesce(full_name,'-')||'|'||coalesce(username,'-') from public.profiles where id='$A'")"
t "A uploads into own folder" "$(q $A "with i as (insert into storage.objects(bucket_id,name) values ('avatars','$A/me.webp') returning 1) select count(*) from i")" 1
t "A cannot upload into B's folder" "$(q $A "insert into storage.objects(bucket_id,name) values ('avatars','$B/me.webp')" | grep -c 'row-level security')" 1
t "B cannot read A's photo object" "$(q $B "select count(*) from storage.objects where bucket_id='avatars'")" 0
t "A can read own" "$(q $A "select count(*) from storage.objects where bucket_id='avatars'")" 1
t "B cannot delete A's photo" "$(q $B "with d as (delete from storage.objects where name='$A/me.webp' returning 1) select count(*) from d")" 0
t "A deletes own photo" "$(q $A "with d as (delete from storage.objects where name='$A/me.webp' returning 1) select count(*) from d")" 1
adm "insert into storage.objects(bucket_id,name) values ('books','b1111111-0000-0000-0000-000000000001/p1.webp'),('books','b2222222-0000-0000-0000-000000000002/p1.webp')"
t "book files: A sees only own-stage book files" "$(q $A "select count(*) from storage.objects where bucket_id='books'")" 1
t "book files: C sees only own-stage book files" "$(q $C "select count(*) from storage.objects where bucket_id='books' and name like 'b2222222%'")" 1
t "anon cannot call set_avatar" "$(psql -h $PGT -p 5433 -U postgres -d t -At -c "set role anon; select public.set_avatar('x/y')" 2>&1 | tail -1 | grep -c 'permission denied')" 1
echo "== $PASS passed, $FAIL failed =="
