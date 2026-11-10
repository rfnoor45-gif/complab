import os as _os; ROOT=_os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)),'..'))  # repo root
import json,glob,os,re,sys
from dataset import META,GRADES,SPEC,uid
OUT=ROOT+'/supabase/seed'; os.makedirs(OUT,exist_ok=True)
def q(s):
    if s is None: return 'null'
    s=str(s); tag='$q$'
    assert tag not in s
    return f"{tag}{s}{tag}"
def n(x): return 'null' if x is None else str(int(x))
PUB='وزارة التربية - المديرية العامة للتعليم المهني (العراق)'
import re as _re
TABLE_REF=_re.compile(r'جدول\s*\(?\s*\d')
def lesson_gate(l,has_table):
    """Publish OCR text only when it is long enough, not mostly noise, and does not depend on a table
    (OCR cannot preserve table structure). Everything else waits for human review."""
    if l['chars']<250: return 'in_review','نص قصير جداً (أقل من 250 حرفاً)'
    tot=l['paras_kept']+l['paras_dropped']
    if tot and l['paras_dropped']/tot>0.4: return 'in_review','نسبة عالية من الفقرات الضجيجية (لقطات شاشة/أشكال)'
    if has_table: return 'in_review','يشير إلى جدول: بنية الجداول من OCR غير موثوقة'
    return 'published','نص مستخرج آلياً غير مراجع'
def global_sql():
    s=['-- generated: curriculum scaffold (idempotent)','begin;']
    s.append(f"insert into public.specialties(id,name) values('{uid('spec')}',{q(SPEC)}) on conflict (id) do nothing;")
    for g,name in GRADES.items():
        s.append(f"insert into public.grades(id,specialty_id,name,sort_order) values('{uid('grade',g)}','{uid('spec')}',{q(name)},{g}) on conflict (id) do update set name=excluded.name,sort_order=excluded.sort_order;")
    for b,m in META.items():
        s.append(f"insert into public.subjects(id,grade_id,name,sort_order) values('{uid('subj',m['slug'])}','{uid('grade',m['grade'])}',{q(m['subject'])},{b}) on conflict (id) do update set name=excluded.name;")
    s.append('commit;')
    open(f'{OUT}/0003_curriculum.sql','w').write('\n'.join(s)+'\n')
def book_sql(b):
    d=json.load(open(f'data/b{b}.json')); m=META[b]
    sid=uid('subj',m['slug']); stats={'published':0,'in_review':0,'chunks':0,'lessons':0}
    npages=max(c['page_end'] for c in d['chapters'] if c['page_end'])
    s=['begin;']
    s.append(f"insert into public.books(id,subject_id,title,publisher,edition,publication_year,rights_status,ingestion_status,slug,total_pages,page_offset,extraction_method,extraction_notes) values('{d['id']}','{sid}',{q(d['title'])},{q(PUB)},{q(m['edition'])},{n(m['year'])},'unverified','ocr_extracted',{q(m['slug'])},{n(npages)},{d['page_offset']},'tesseract 5 ara+eng psm3 250dpi',{q('OCR غير مراجع بشرياً. بنية الجداول والأشكال غير موثوقة. أرقام الصفحات = صفحة PDF - '+str(d['page_offset']))}) on conflict (id) do update set total_pages=excluded.total_pages,page_offset=excluded.page_offset,extraction_notes=excluded.extraction_notes;")
    for c in d['chapters']:
        s.append(f"insert into public.chapters(id,book_id,title,chapter_number,sort_order,page_start,page_end) values('{c['id']}','{d['id']}',{q(c['title'])},{c['n']},{c['n']},{n(c['page_start'])},{n(c['page_end'])}) on conflict (id) do update set title=excluded.title,page_start=excluded.page_start,page_end=excluded.page_end;")
        for l in c['lessons']:
            if not l['chunks']: continue
            text='\n'.join(ck['text'] for ck in l['chunks'])
            has_table=bool(TABLE_REF.search(text))
            status,reason=lesson_gate(l,has_table)
            stats[status]+=1; stats['lessons']+=1; stats['chunks']+=len(l['chunks'])
            slug=f"{m['slug']}-c{c['n']}-{l['kind']}{l['number']}"+(f"-p{l['part']}" if l.get('part') else '')
            order=c['n']*10000+l['order']
            content={'schema':1,'kind':l['kind'],'verification':'ocr_unreviewed','blocks':[{'type':'text','text':ck['text'],'pages':[ck['page_start'],ck['page_end']]} for ck in l['chunks']],
                     'quality':{'paras_kept':l['paras_kept'],'paras_dropped':l['paras_dropped'],'has_table':has_table,'visual_refs':l['visual_refs'],'gate_reason':reason}}
            src={'book':d['title'],'book_slug':m['slug'],'chapter':c['n'],'chapter_title':c['title'],'pages':[l['page_start'],l['page_end']],'page_offset':d['page_offset']}
            s.append(f"insert into public.lessons(id,subject_id,chapter_id,title,sort_order,slug,section_number,source_book_id,source_page_start,source_page_end) values('{l['id']}','{sid}','{c['id']}',{q(l['title'])},{order},{q(slug)},{q(l['number'])},'{d['id']}',{n(l['page_start'])},{n(l['page_end'])}) on conflict (id) do update set title=excluded.title,sort_order=excluded.sort_order,source_page_start=excluded.source_page_start,source_page_end=excluded.source_page_end;")
            s.append(f"insert into public.lesson_versions(id,lesson_id,version,status,content,source_metadata) values('{uid('lv',l['id'],1)}','{l['id']}',1,'{status}',{q(json.dumps(content,ensure_ascii=False))}::jsonb,{q(json.dumps(src,ensure_ascii=False))}::jsonb) on conflict (id) do update set status=excluded.status,content=excluded.content,source_metadata=excluded.source_metadata;")
            for ck in l['chunks']:
                meta={'kind':l['kind'],'visual':ck['visual'],'weird':ck['weird'],'ocr':'tesseract'}
                s.append(f"insert into public.document_chunks(id,book_id,subject_id,chapter_id,lesson_id,chunk_index,page_start,page_end,pdf_page_start,pdf_page_end,section_title,chunk_text,metadata) values('{ck['id']}','{d['id']}','{sid}','{c['id']}','{l['id']}',{ck['index']},{n(ck['page_start'])},{n(ck['page_end'])},{ck['pdf_start']},{ck['pdf_end']},{q(l['title'])},{q(ck['text'])},{q(json.dumps(meta,ensure_ascii=False))}::jsonb) on conflict (id) do update set chunk_text=excluded.chunk_text,page_start=excluded.page_start,page_end=excluded.page_end,lesson_id=excluded.lesson_id;")
    s.append('commit;')
    open(f"{OUT}/0004_book_{b}_{m['slug']}.sql",'w').write('\n'.join(s)+'\n')
    return stats
if __name__=='__main__':
    global_sql()
    for b in [int(x) for x in sys.argv[1:]] or list(META):
        print(b,META[b]['title'],book_sql(b))
