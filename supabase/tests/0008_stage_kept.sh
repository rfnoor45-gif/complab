# Required test 7: removing the stage UI does not delete stage data. Editing name / username / photo never changes profiles.grade_id.
export PATH=/usr/lib/postgresql/16/bin:$PATH; PGT=${PGT:-/tmp/pgt}
q(){ psql -h $PGT -p 5433 -U postgres -d t -At -c "set role authenticated; select set_config('request.jwt.claim.sub','$1',false); $2" 2>&1 | tail -1; }
adm(){ psql -h $PGT -p 5433 -U postgres -d t -At -q -c "$1" 2>&1 | tail -1; }
A=00000000-0000-0000-0000-00000000000a; G1=11111111-0000-0000-0000-000000000001
PASS=0; FAIL=0; t(){ if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "PASS $1  [$2]"; else FAIL=$((FAIL+1)); echo "FAIL $1  got [$2] want [$3]"; fi; }
adm "update public.profiles set grade_id='$G1' where id='$A'"
t "stage saved on the profile" "$(adm "select grade_id from public.profiles where id='$A'")" "$G1"
q $A "select public.set_profile('اسم جديد كامل','new_name_1',null)" >/dev/null
t "set_profile (name + username) keeps the stage" "$(adm "select grade_id from public.profiles where id='$A'")" "$G1"
t "name and username updated" "$(adm "select full_name||'|'||username from public.profiles where id='$A'")" "اسم جديد كامل|new_name_1"
q $A "select public.set_avatar('$A/photo.webp',null)" >/dev/null
t "set_avatar (photo change) keeps the stage" "$(adm "select grade_id from public.profiles where id='$A'")" "$G1"
q $A "select public.set_avatar(null,null)" >/dev/null
t "photo delete keeps the stage" "$(adm "select grade_id from public.profiles where id='$A'")" "$G1"
t "a client cannot change grade_id through the profile RPCs (only the stage picker onboarding does)" "$(q $A "select public.set_profile('اسم جديد كامل','new_name_1','x')" >/dev/null; adm "select grade_id from public.profiles where id='$A'")" "$G1"
echo "$PASS passed, $FAIL failed"; [ $FAIL = 0 ]
