export PATH=/usr/lib/postgresql/16/bin:$PATH
q(){ # q <uid> <sql>
  psql -h ${PGT:-/tmp/pgt} -p 5433 -U postgres -d t -At -c "set role authenticated; select set_config('request.jwt.claim.sub','$1',false); $2" 2>&1 | tail -1; }
A=00000000-0000-0000-0000-00000000000a; B=00000000-0000-0000-0000-00000000000b; C=00000000-0000-0000-0000-00000000000c
echo "1 new username available (A):        $(q $A "select public.username_available('Mohammed_01')")"
echo "2 A registers 'Mohammed_01':         $(q $A "select public.set_profile('محمد علي','Mohammed_01','a1')")"
echo "3 B checks same (case differs):      $(q $B "select public.username_available('mohammed_01')")"
echo "4 B tries to save it:                $(q $B "select public.set_profile('طالب ب','MOHAMMED_01')")"
echo "5 A checks own name (still ok):      $(q $A "select public.username_available('mohammed_01')")"
echo "6 A renames -> 'mo.ali':             $(q $A "select public.set_profile('محمد علي','mo.ali')")"
echo "7 B can now take the released name:  $(q $B "select public.set_profile('طالب ب','mohammed_01')")"
echo "8 A tries B's name:                  $(q $A "select public.set_profile('محمد علي','mohammed_01')")"
echo "9 invalid formats:  $(q $C "select public.set_profile('سارة','ab')") $(q $C "select public.set_profile('سارة','1abc')") $(q $C "select public.set_profile('سارة','a..b')") $(q $C "select public.set_profile('سارة','محمد')")"
echo "10 reserved:                         $(q $C "select public.set_profile('سارة','Admin')")"
echo "11 bad full name:                    $(q $C "select public.set_profile('x','newuser')")"
echo "12 C new row via upsert (no prior profile row):  $(q $C "select public.set_profile('سارة أحمد','sara_a')")"
echo "13 unauthenticated:                  $(psql -h ${PGT:-/tmp/pgt} -p 5433 -U postgres -d t -At -c "set role authenticated; select set_config('request.jwt.claim.sub','',false); select public.set_profile('x y','zzzz')" 2>&1 | tail -1)"
echo "14 anon cannot call:                 $(psql -h ${PGT:-/tmp/pgt} -p 5433 -U postgres -d t -At -c "set role anon; select public.username_available('x')" 2>&1 | tail -1 | cut -c1-70)"
echo "15 direct UPDATE stealing a name is blocked by the unique index:"; q $B "update public.profiles set username='sara_a' where id='$B'" | cut -c1-120
echo "16 RLS: B can't read A's row:  rows seen by B = $(q $B "select count(*) from public.profiles where id='$A'")"
echo "17 legacy display_name preserved:    $(psql -h ${PGT:-/tmp/pgt} -p 5433 -U postgres -d t -At -c "select string_agg(display_name,',' order by id) from public.profiles where display_name is not null")"
echo "--- concurrency: 12 different students claim the same username at the same instant ---"
psql -h ${PGT:-/tmp/pgt} -p 5433 -U postgres -d t -q -c "insert into auth.users(id) select ('10000000-0000-0000-0000-'||lpad(g::text,12,'0'))::uuid from generate_series(1,12) g"
for g in $(seq 1 12); do U=10000000-0000-0000-0000-$(printf %012d $g); ( q $U "select public.set_profile('طالب $g','racer')" > ${PGT:-/tmp/pgt}/r$g.out ) & done; wait
cat ${PGT:-/tmp/pgt}/r*.out | sed 's/"username".*//' | sort | uniq -c
psql -h ${PGT:-/tmp/pgt} -p 5433 -U postgres -d t -At -c "select 'rows holding racer: '||count(*) from public.profiles where username='racer'"
