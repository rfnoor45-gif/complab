-- generated: curriculum scaffold (idempotent)
begin;
insert into public.specialties(id,name) values('1ac4295d-81d7-5fd7-bfec-738afc7fb14b',$q$الحاسوب وتقنية المعلومات$q$) on conflict (id) do nothing;
insert into public.grades(id,specialty_id,name,sort_order) values('ae857993-6cd0-5f70-90a7-303b12d2eeaa','1ac4295d-81d7-5fd7-bfec-738afc7fb14b',$q$الصف الأول (عام)$q$,1) on conflict (id) do update set name=excluded.name,sort_order=excluded.sort_order;
insert into public.grades(id,specialty_id,name,sort_order) values('487acdd1-6f1a-5224-81c1-d4318b76e780','1ac4295d-81d7-5fd7-bfec-738afc7fb14b',$q$الصف الثاني$q$,2) on conflict (id) do update set name=excluded.name,sort_order=excluded.sort_order;
insert into public.grades(id,specialty_id,name,sort_order) values('20050199-fd9b-5586-9751-ed9bf125adee','1ac4295d-81d7-5fd7-bfec-738afc7fb14b',$q$الصف الثالث$q$,3) on conflict (id) do update set name=excluded.name,sort_order=excluded.sort_order;
insert into public.subjects(id,grade_id,name,sort_order) values('dac51174-b7f9-5f64-a8db-044ffa9e147d','20050199-fd9b-5586-9751-ed9bf125adee',$q$المعالجات الدقيقة$q$,1) on conflict (id) do update set name=excluded.name;
insert into public.subjects(id,grade_id,name,sort_order) values('8d410abc-3085-5df6-8011-ba49220a14e6','20050199-fd9b-5586-9751-ed9bf125adee',$q$صيانة الحاسوب$q$,2) on conflict (id) do update set name=excluded.name;
insert into public.subjects(id,grade_id,name,sort_order) values('db1d399d-7897-54f3-aaa3-ad0aee66482e','ae857993-6cd0-5f70-90a7-303b12d2eeaa',$q$تجميع الحاسوب$q$,3) on conflict (id) do update set name=excluded.name;
insert into public.subjects(id,grade_id,name,sort_order) values('892b7c8b-a19e-5f57-a88f-917f9df46286','20050199-fd9b-5586-9751-ed9bf125adee',$q$مختبر وشبكات الإنترنت$q$,4) on conflict (id) do update set name=excluded.name;
insert into public.subjects(id,grade_id,name,sort_order) values('90736e80-5de7-5888-8ced-078794afe5ae','ae857993-6cd0-5f70-90a7-303b12d2eeaa',$q$مبادئ الاتصالات والشبكات$q$,5) on conflict (id) do update set name=excluded.name;
insert into public.subjects(id,grade_id,name,sort_order) values('55c8c89e-ce58-526f-bba3-f0d352af7de6','ae857993-6cd0-5f70-90a7-303b12d2eeaa',$q$تطبيقات الحاسوب$q$,6) on conflict (id) do update set name=excluded.name;
insert into public.subjects(id,grade_id,name,sort_order) values('66615858-aaf3-5c88-b6e1-eee5d689e566','487acdd1-6f1a-5224-81c1-d4318b76e780',$q$التصميم المنطقي$q$,7) on conflict (id) do update set name=excluded.name;
insert into public.subjects(id,grade_id,name,sort_order) values('f8e9ad54-4973-553d-bd37-dfe32f43e5d8','487acdd1-6f1a-5224-81c1-d4318b76e780',$q$شبكات الحاسوب$q$,8) on conflict (id) do update set name=excluded.name;
insert into public.subjects(id,grade_id,name,sort_order) values('23be8818-ee8b-549f-85fc-5a59cb7a4cd0','487acdd1-6f1a-5224-81c1-d4318b76e780',$q$صيانة الحاسوب$q$,9) on conflict (id) do update set name=excluded.name;
commit;
