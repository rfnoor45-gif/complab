import re,json,sys
from common import load
from build import sim,page_lines,norm,is_ad
from toc_data import parse,BOOK_LAST
from dataset import META,paragraphs,chunk_paras,reliable,weird,VIS,uid,split_long
OFF=2
B3_TITLES={6:'المنافذ والموصلات',7:'برامج كشف وتشخيص الأعطال'}
def pl(pdf): return pdf-OFF if pdf-OFF>=1 else None
def locate(pages,e,exp_pdf,min_pdf,span=3):
    best=(0,None,None)
    for pdf in range(max(min_pdf,exp_pdf-span),exp_pdf+span+1):
        d=pages.get(pdf)
        if not d: continue
        for i,l in enumerate(page_lines(d)):
            l=l.strip()
            if len(l)<3: continue
            if e['kind']=='questions':
                s=1.0 if ('اسئلة' in norm(l) and 'الفصل' in norm(l) and len(l)<40) else 0
            else:
                if len(l)>len(e['title'])*2+25: continue
                s=sim(l,e['title'])
                if e['kind']=='sec' and re.search(r'(^|\D)%d\s*[-–]\s*%d(\D|$)|(^|\D)%d\s*[-–]\s*%d(\D|$)'%(e['ch'],e['n'],e['n'],e['ch']),l[:16]): s=max(s,0.5)+0.3
            s-=0.12*abs(pdf-exp_pdf)    # prefer the page printed in the contents list
            if s>best[0]: best=(s,pdf,i)
    return best
def build_toc_book(b):
    m=META[b]; allp=load(b); pages={d['pdf_page']:d for d in allp if not is_ad(d)}
    ents=parse(b); first_pdf=min(e['page'] for e in ents)+OFF
    last_pdf=BOOK_LAST[b]+OFF
    # boundaries: (pdf,line_index) per entry
    bounds=[];report=[]
    prev=(first_pdf,0)
    for e in ents:
        exp=e['page']+OFF
        s,pdf,i=locate(pages,e,exp,first_pdf-1)
        thr=0.85 if e['kind']!='questions' else 0.9
        if s>=(thr if abs((pdf or exp)-exp)<2 else 1.2) and pdf is not None: pos=(pdf,i) if (pdf,i)>=prev else prev; how='located'
        else: pos=(max(exp,prev[0]),0) if exp>=prev[0] else prev; how='toc_page'
        if how=='located' and pos[1]<=1: pos=(pos[0],0)   # heading at page top: whole page belongs to the new entry
        bounds.append((e,pos,how,round(s,2))); prev=pos
    # lines per page with tags
    def lines_between(p0,i0,p1,i1):
        out=[]
        for pdf in range(p0,p1+1):
            d=pages.get(pdf)
            if not d: continue
            ls=page_lines(d)
            a=i0 if pdf==p0 else 0
            z=i1 if pdf==p1 else len(ls)
            out+= [(pdf,l.strip()) for l in ls[a:z]]
        # keep blank separators (page_lines retains '')
        return out
    book={'id':uid('book',m['slug']),**m,'page_offset':OFF,'offset_agreement':1.0,'chapters':[],'unmatched':[],'structure':'toc_transcribed','toc_checks':[]}
    chaps=[x for x in bounds if x[0]['kind']=='chapter']
    ci=0
    for k,(ce,cpos,chow,cs) in enumerate(chaps):
        cn=ce['ch']
        end_pos=(chaps[k+1][1] if k+1<len(chaps) else (last_pdf+1,0))
        ch={'id':uid('ch',m['slug'],cn),'n':cn,'title':ce['title'],'pdf_start':cpos[0],'pdf_end':end_pos[0]-(1 if end_pos[1]==0 else 0),'lessons':[]}
        ch['page_start']=pl(ch['pdf_start']); ch['page_end']=pl(ch['pdf_end'])
        inner=[x for x in bounds if x[0]['ch']==cn and x[0]['kind']!='chapter']
        segs=[]
        if inner and (inner[0][1]>cpos): segs.append(({'kind':'sec','n':0,'title':'مدخل الفصل: '+ce['title']},cpos,inner[0][1],'located',1))
        for j,(e,pos,how,s) in enumerate(inner):
            nxt=inner[j+1][1] if j+1<len(inner) else end_pos
            segs.append((e,pos,nxt,how,s))
        for si,(e,a,z,how,s) in enumerate(segs):
            items=lines_between(a[0],a[1],z[0],z[1])
            allp=paragraphs(items)
            if not allp: continue
            paras=[x for x in allp if reliable(x[1])]; dropped=[x for x in allp if not reliable(x[1])]
            if not paras: continue
            text='\n'.join(t for _,t in paras); pdfs=[p for p,_ in paras]
            kind=e['kind']; num=e.get('n',0)
            title=e['title'] if kind!='questions' else 'أسئلة الفصل'
            les={'id':uid('les',m['slug'],cn,kind,num),'kind':kind,'number':num,'title':title,'order':si,'pdf_start':min(pdfs),'pdf_end':max(pdfs),
                 'page_start':pl(min(pdfs)),'page_end':pl(max(pdfs)),'chars':len(text),'paras_kept':len(paras),'paras_dropped':len(dropped),
                 'dropped_chars':sum(len(x[1]) for x in dropped),'weird':round(weird(text),4),'visual_refs':len(VIS.findall(text)),'chunks':[],'locate':how,'toc_page':e.get('page')}
            for grp in chunk_paras(paras):
                t='\n'.join(x[1] for x in grp); ps=[x[0] for x in grp]
                les['chunks'].append({'id':uid('chunk',m['slug'],ci),'index':ci,'text':t,'pdf_start':min(ps),'pdf_end':max(ps),'page_start':pl(min(ps)),'page_end':pl(max(ps)),'weird':round(weird(t),4),'visual':bool(VIS.search(t))})
                ci+=1
            ch['lessons'].append(les)
            book['toc_checks'].append((cn,kind,num,title[:30],how,s,e.get('page'),pl(a[0])))
        ch['lessons']=split_long(ch['lessons'],m['slug'],cn,max_pages=10,window=8)
        book['chapters'].append(ch)
    return book
if __name__=='__main__':
    for b in map(int,sys.argv[1:]):
        d=build_toc_book(b)
        json.dump(d,open(f'data/b{b}.json','w'),ensure_ascii=False)
        nl=sum(len(c['lessons']) for c in d['chapters']); nc=sum(len(l['chunks']) for c in d['chapters'] for l in c['lessons'])
        loc=sum(1 for x in d['toc_checks'] if x[4]=='located'); 
        print(b,d['title'],'chapters',len(d['chapters']),'lessons',nl,'chunks',nc,'located',loc,'/',len(d['toc_checks']))
        for x in d['toc_checks']:
            if x[4]!='located': print('    toc-page fallback:',x)
            elif x[6] is not None and x[7] is not None and abs(x[6]-x[7])>=2: print('    corrected vs ToC:',x)

def build_window_book(b,titles,win=5):
    m=META[b]; allp=load(b); pages={d['pdf_page']:d for d in allp if not is_ad(d)}
    old=json.load(open(f'data_old/b{b}.json'))
    book={'id':uid('book',m['slug']),**m,'page_offset':OFF,'offset_agreement':1.0,'chapters':[],'unmatched':[],'structure':'page_windows','toc_checks':[]}
    ci=0
    for oc in old['chapters']:
        cn=oc['n']; title=titles.get(cn,oc['title'])
        ch={'id':uid('ch',m['slug'],cn),'n':cn,'title':title,'pdf_start':oc['pdf_start'],'pdf_end':oc['pdf_end'],'page_start':pl(oc['pdf_start']),'page_end':pl(oc['pdf_end']),'lessons':[]}
        items=[]; q_idx=None
        for pdf in range(oc['pdf_start'],oc['pdf_end']+1):
            d=pages.get(pdf)
            if d: items+=[(pdf,l.strip()) for l in page_lines(d)]
        for i,(pdf,l) in enumerate(items):
            if 'اسئلة' in norm(l) and 'الفصل' in norm(l) and len(l)<40 and pdf>oc['pdf_start']+3: q_idx=i; break
        body=items[:q_idx] if q_idx is not None else items
        qs=items[q_idx:] if q_idx is not None else []
        groups={}
        for pdf,l in body: groups.setdefault((pdf-oc['pdf_start'])//win,[]).append((pdf,l))
        segs=[(g,v,'sec') for g,v in sorted(groups.items())]
        if qs: segs.append((99,qs,'questions'))
        for si,(g,v,kind) in enumerate(segs):
            allp_=paragraphs(v); paras=[x for x in allp_ if reliable(x[1])]; dropped=[x for x in allp_ if not reliable(x[1])]
            if not paras: continue
            text='\n'.join(t for _,t in paras); pdfs=[p for p,_ in paras]
            a,z=pl(min(pdfs)),pl(max(pdfs))
            lt='أسئلة الفصل' if kind=='questions' else f"{title} — ص {a}–{z}"
            les={'id':uid('les',m['slug'],cn,kind,g if kind=='sec' else 0),'kind':kind,'number':(g+1 if kind=='sec' else 0),'title':lt,'order':si,'pdf_start':min(pdfs),'pdf_end':max(pdfs),'page_start':a,'page_end':z,
                 'chars':len(text),'paras_kept':len(paras),'paras_dropped':len(dropped),'dropped_chars':sum(len(x[1]) for x in dropped),'weird':round(weird(text),4),'visual_refs':len(VIS.findall(text)),'chunks':[],'locate':'window'}
            for grp in chunk_paras(paras):
                t='\n'.join(x[1] for x in grp); ps=[x[0] for x in grp]
                les['chunks'].append({'id':uid('chunk',m['slug'],ci),'index':ci,'text':t,'pdf_start':min(ps),'pdf_end':max(ps),'page_start':pl(min(ps)),'page_end':pl(max(ps)),'weird':round(weird(t),4),'visual':bool(VIS.search(t))})
                ci+=1
            ch['lessons'].append(les)
        book['chapters'].append(ch)
    return book
def build_heading_book6():
    d=json.load(open('data_old/b6.json')); d['structure']='headings_fuzzy'
    t={1:'نظام التشغيل Windows 7',2:'معالج النصوص Word 2010',3:'الجداول الإلكترونية Excel 2010'}
    for c in d['chapters']: c['title']=t[c['n']]
    d['toc_checks']=[]; return d
