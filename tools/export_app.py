import os as _os; ROOT=_os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)),'..'))  # repo root
import json,os,sys
from dataset import META,GRADES,SPEC,uid
from emit import lesson_gate,TABLE_REF,q as sq
from modules_src import MODULES
from quizzes_src import QUIZ
from verify_modules import run as verify_modules
OUT=ROOT+'/mobile/assets/content'; os.makedirs(OUT,exist_ok=True)
assert verify_modules()==0, 'unverified module claims'
cur={'schema':1,'specialty':SPEC,'grades':[],'subjects':[],'chapters':[],'lessons':[],'books':[]}
for g,name in GRADES.items(): cur['grades'].append({'id':uid('grade',g),'name':name,'order':g})
lesson_index={}   # (book num) -> list of (page_start,page_end,lesson_id,status)
stats={}
for b,m in META.items():
    d=json.load(open(f'data/b{b}.json')); sid=uid('subj',m['slug'])
    cur['subjects'].append({'id':sid,'gradeId':uid('grade',m['grade']),'name':m['subject'],'slug':m['slug'],'bookTitle':d['title'],'order':b})
    cur['books'].append({'slug':m['slug'],'title':d['title'],'subjectId':sid,'pageOffset':d['page_offset'],'edition':m['edition'],'structure':d.get('structure','toc_transcribed')})
    pub=rev=0; lesson_index[b]=[]
    for c in d['chapters']:
        cur['chapters'].append({'id':c['id'],'subjectId':sid,'n':c['n'],'title':c['title'],'pageStart':c['page_start'],'pageEnd':c['page_end']})
        for l in c['lessons']:
            if not l['chunks']: continue
            text='\n'.join(k['text'] for k in l['chunks']); st,reason=lesson_gate(l,bool(TABLE_REF.search(text)))
            lesson_index[b].append((l['page_start'],l['page_end'],l['id'],st))
            if st!='published': rev+=1; continue
            pub+=1
            cur['lessons'].append({'id':l['id'],'subjectId':sid,'chapterId':c['id'],'kind':l['kind'],'number':l['number'],'title':l['title'],'order':c['n']*10000+l['order'],
              'pages':[l['page_start'],l['page_end']],'blocks':[{'t':k['text'],'p':[k['page_start'],k['page_end']],'v':bool(k['visual'])} for k in l['chunks']]})
    stats[b]=(pub,rev)
json.dump(cur,open(f'{OUT}/curriculum.json','w'),ensure_ascii=False,separators=(',',':'))
# verified modules only
mods=[]
for m in MODULES:
    mm={k:v for k,v in m.items() if k!='claims'}
    mm['claims']={c['id']:{'text':c['text'],'book':c['book'],'page':c['page'],'pages':c['pages'],'verify':c['verify']} for c in m['claims'] if c.get('verified')}
    mods.append(mm)
json.dump({'schema':1,'modules':mods},open(f'{OUT}/modules.json','w'),ensure_ascii=False,separators=(',',':'))
# quizzes
def lesson_for(bnum,page):
    cands=[x for x in lesson_index[bnum] if x[0] is not None and x[0]<=page<=x[1]]
    cands.sort(key=lambda x:(x[3]!='published',x[1]-x[0]))
    return cands[0] if cands else None
qs=[];sql=['begin;']
for i,q in enumerate(QUIZ):
    les=lesson_for(q['bnum'],q['page'])
    qid=uid('quiz',q['book'],i)
    item={'id':qid,'bookSlug':q['book'],'lessonId':les[2] if les else None,'page':q['page'],'stem':q['stem'],'options':q['options'],'answer':q['answer'],'explanation':q['explanation'],
          'source':{'book':[v[2] for v in __import__('quizzes_src').B.values() if v[0]==q['book']][0],'page':q['page']},'verified':'anchor_check'}
    qs.append(item)
    if les:
        lv=uid('lv',les[2],1)
        sql.append(f"insert into public.questions(id,lesson_version_id,question_type,prompt,options,answer_key,explanation) values('{qid}','{lv}','mcq',{sq(q['stem'])},{sq(json.dumps(q['options'],ensure_ascii=False))}::jsonb,{sq(json.dumps({'correct':q['answer']}))}::jsonb,{sq(q['explanation']+' (المصدر: '+item['source']['book']+'، ص '+str(q['page'])+')')}) on conflict (id) do update set prompt=excluded.prompt,options=excluded.options,answer_key=excluded.answer_key,explanation=excluded.explanation;")
sql.append('commit;')
json.dump({'schema':1,'questions':qs},open(f'{OUT}/quizzes.json','w'),ensure_ascii=False,separators=(',',':'))
open(ROOT+'/supabase/seed/0005_questions.sql','w').write('\n'.join(sql)+'\n')
print('lessons shipped',len(cur['lessons']),'chapters',len(cur['chapters']),'questions',len(qs),'unlinked',sum(1 for x in qs if not x['lessonId']))
for f in os.listdir(OUT): print(f,os.path.getsize(f'{OUT}/{f}')//1024,'KB')
print({k:v for k,v in stats.items()})
