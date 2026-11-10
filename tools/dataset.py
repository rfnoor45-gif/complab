import json,re,uuid,hashlib,glob,os
from build import *
NS=uuid.UUID('6f1c2d7e-3b1a-4c55-9a0e-5d2f1b7c9e11')
def uid(*p): return str(uuid.uuid5(NS,'|'.join(map(str,p))))
SPEC='الحاسوب وتقنية المعلومات'
GRADES={1:'الصف الأول (عام)',2:'الصف الثاني',3:'الصف الثالث'}
META={
 1:dict(slug='microprocessors-g3',title='المعالجات الدقيقة',grade=3,subject='المعالجات الدقيقة',edition=None,year=None),
 2:dict(slug='pc-maintenance-g3',title='صيانة الحاسوب (الصف الثالث)',grade=3,subject='صيانة الحاسوب',edition=None,year=None),
 3:dict(slug='pc-assembly-g1',title='تجميع الحاسوب',grade=1,subject='تجميع الحاسوب',edition='السابعة',year=2024),
 4:dict(slug='internet-lab-g3',title='مختبر وشبكات الإنترنت',grade=3,subject='مختبر وشبكات الإنترنت',edition='السادسة',year=2023),
 5:dict(slug='comm-networks-g1',title='مبادئ الاتصالات والشبكات',grade=1,subject='مبادئ الاتصالات والشبكات',edition='السادسة',year=2024),
 6:dict(slug='computer-apps-g1',title='تطبيقات الحاسوب',grade=1,subject='تطبيقات الحاسوب',edition=None,year=None),
 7:dict(slug='logic-design-g2',title='التصميم المنطقي',grade=2,subject='التصميم المنطقي',edition=None,year=None),
 8:dict(slug='computer-networks-g2',title='شبكات الحاسوب',grade=2,subject='شبكات الحاسوب',edition=None,year=None),
 9:dict(slug='pc-maintenance-g2',title='صيانة الحاسوب (الصف الثاني)',grade=2,subject='صيانة الحاسوب',edition=None,year=None),
}
ALLOWED=re.compile(r'[؀-ۿA-Za-z0-9\s.,:;()\-–/%+=×÷؟،?!"\'«»\[\]]')
def weird(t):
    return 0 if not t else sum(1 for ch in t if not ALLOWED.match(ch))/len(t)
VIS=re.compile(r'(جدول|الجدول|شكل|الشكل|مخطط|الرسم)\s*(رقم)?\s*[\(\d]')
AR=re.compile(r'^[\u0621-\u064A]+$')
PUNC=re.compile(r'[\u064B-\u065F.,:;()،؟"\'«»\[\]!?\-–/%+=×÷]')
def reliable(t):
    toks=[w for w in re.split(r'\s+',t) if w]
    if not toks: return False
    good=garble=0
    for w in toks:
        x=PUNC.sub('',w)
        if not x: continue
        if re.fullmatch(r'[\u0621-\u064A]+',x):
            if len(x)>=3: good+=1
        elif re.fullmatch(r'[A-Za-z0-9_]+',x) or re.fullmatch(r'[\u0660-\u0669\d]+',x): pass
        else: garble+=1
    return good>=2 and garble/len(toks)<=0.2 and good>=0.25*len(toks) and weird(t)<0.03
def paragraphs(items):
    out=[];cur=[];pg=None
    for p,l in items:
        if l=='' :
            if cur: out.append((pg,' '.join(cur))); cur=[];pg=None
        else:
            if pg is None: pg=p
            cur.append(l)
    if cur: out.append((pg,' '.join(cur)))
    return out
def chunk_paras(paras,target=1100):
    out=[];buf=[];size=0
    for pg,t in paras:
        if buf and size+len(t)>target:
            out.append(buf);buf=[];size=0
        buf.append((pg,t));size+=len(t)
    if buf: out.append(buf)
    return out
def split_long(lessons,slug,cn,max_pages=8,window=6):
    out=[]
    for l in lessons:
        if l['page_start'] is None or l['page_end'] is None or l['page_end']-l['page_start']+1<=max_pages or not l['chunks']:
            out.append(l); continue
        k=0; groups={}
        for ck in l['chunks']:
            w=((ck['page_start'] or l['page_start'])-l['page_start'])//window
            groups.setdefault(w,[]).append(ck)
        for w,cks in sorted(groups.items()):
            k+=1
            ps=[c['page_start'] for c in cks if c['page_start']]; pe=[c['page_end'] for c in cks if c['page_end']]
            sub=dict(l); sub['id']=uid('les',slug,cn,l['kind'],l['number'],'part',k)
            sub['title']=f"{l['title']} — الجزء {k}"; sub['chunks']=cks; sub['chars']=sum(len(c['text']) for c in cks)
            sub['page_start']=min(ps); sub['page_end']=max(pe); sub['pdf_start']=min(c['pdf_start'] for c in cks); sub['pdf_end']=max(c['pdf_end'] for c in cks)
            sub['part']=k; sub['order']=l['order']*100+k
            out.append(sub)
    return out
def make(b,off):
    m=META[b]; bk=build_book(b,{}); off=off if off is not None else 2
    pl=lambda pdf: pdf-off if pdf-off>=1 else None
    book={'id':uid('book',m['slug']),**m,'page_offset':off,'offset_agreement':round(bk['agree'],3),'chapters':[],'unmatched':bk['unmatched']}
    ci=0
    for c in bk['chapters']:
        ch={'id':uid('ch',m['slug'],c['n']),'n':c['n'],'title':c['title'],'pdf_start':c['pdf_page'],'pdf_end':c['end_pdf'],'page_start':pl(c['pdf_page']),'page_end':pl(c['end_pdf']),'lessons':[]}
        for si,s in enumerate(c['sections']):
            allp=paragraphs(s['items'])
            if not allp: continue
            paras=[x for x in allp if reliable(x[1])]
            dropped=[x for x in allp if not reliable(x[1])]
            if not paras: continue
            text='\n'.join(t for _,t in paras)
            pdfs=[p for p,_ in paras]
            les={'id':uid('les',m['slug'],c['n'],s['kind'],s['number']),'kind':s['kind'],'number':s['number'],'title':s['title'],
                 'order':si,'pdf_start':min(pdfs),'pdf_end':max(pdfs),'page_start':pl(min(pdfs)),'page_end':pl(max(pdfs)),
                 'chars':len(text),'paras_kept':len(paras),'paras_dropped':len(dropped),'dropped_chars':sum(len(x[1]) for x in dropped),'weird':round(weird(text),4),'visual_refs':len(VIS.findall(text)),'chunks':[]}
            if les['kind']=='sec' and str(les['number'])=='0' and les['chars']<150: continue
            for grp in chunk_paras(paras):
                t='\n'.join(x[1] for x in grp); ps=[x[0] for x in grp]
                les['chunks'].append({'id':uid('chunk',m['slug'],ci),'index':ci,'text':t,'pdf_start':min(ps),'pdf_end':max(ps),
                    'page_start':pl(min(ps)),'page_end':pl(max(ps)),'weird':round(weird(t),4),'visual':bool(VIS.search(t))})
                ci+=1
            ch['lessons'].append(les)
        ch['lessons']=split_long(ch['lessons'],m['slug'],c['n'])
        book['chapters'].append(ch)
    return book
if __name__=='__main__':
    import sys
    bs=[int(x) for x in sys.argv[1:]] or list(META)
    for b in bs:
        o,_=offset(load(b))
        data=make(b,o)
        json.dump(data,open(f'data/b{b}.json','w'),ensure_ascii=False)
        nl=sum(len(c['lessons']) for c in data['chapters']); nc=sum(len(l['chunks']) for c in data['chapters'] for l in c['lessons'])
        print(b,data['title'],'chapters',len(data['chapters']),'lessons',nl,'chunks',nc,'offset',data['page_offset'],'unmatched',len(data['unmatched']))
