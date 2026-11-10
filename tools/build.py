import re,json,hashlib,difflib
from common import *
ORD={'الاول':1,'الثاني':2,'الثالث':3,'الرابع':4,'الخامس':5,'السادس':6,'السابع':7,'الثامن':8,'التاسع':9,'العاشر':10,'الحادي عشر':11,'الثاني عشر':12}
def norm(s): return re.sub('[ً-ٟـ]','',s).replace('أ','ا').replace('إ','ا').replace('آ','ا').strip()
def is_ad(d): return 'sadshelp' in d['text'].lower() or 'شبكة المساعد' in d['text']
def keep_line(l):
    l=l.strip()
    if not l: return True
    letters=len(re.findall(r'[ء-يA-Za-z0-9]',l))
    if re.fullmatch(r'[\d\s\-–.]+',l): return False          # bare page numbers
    return letters>=3 or (letters/len(l)>0.6)
def page_lines(d): return [l for l in d['text'].split('\n') if keep_line(l)]
CH=re.compile(r'^الفصل\s+(الاول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر)\s*$')
SEC=re.compile(r'^(\d{1,2})\s*[-–]\s*(\d{1,2})\s+(\S.{2,80})$')
ORDN='|'.join(sorted([k for k in ORD],key=len,reverse=True))
CHX=re.compile(r'^(?:اهداف\s+)?الفصل\s+(\S+)\s*[:：=\-–]?\s*(.*)$')
def ord_of(tok):
    tok=re.sub(r'(.)\1{2,}',r'\1',tok)
    if tok in ORD: return ORD[tok]
    m=difflib.get_close_matches(tok,[k for k in ORD if ' ' not in k],n=1,cutoff=0.85)
    return ORD[m[0]] if m else None
def is_toc_page(t):
    nl=norm(t)
    if re.search(r'رقم الصفحة|^الموضوع|^المحتويات',nl[:200],re.M): return True
    n_ch=len(set(re.findall(r'^الفصل\s+('+ORDN+r')',nl,re.M)))
    if n_ch>=2: return True
    n_tok=len([1 for l in t.split('\n') if TOKEN.search(l) and len(l)<90])
    first=[norm(l) for l in t.split('\n') if l.strip()][:3]
    heading_on_top=any(re.match(r'^(?:اهداف\s+)?الفصل\s+('+ORDN+r')',l) for l in first)
    return n_tok>=8 and n_ch>=1 and not heading_on_top
def find_chapters(pages):
    cands=[]
    for d in pages:
        if is_toc_page(d['text']): continue
        lines=[l.strip() for l in d['text'].split('\n') if l.strip()]
        for i,l in enumerate(lines[:14]):
            nl=norm(l.replace('ى','ي'))
            if nl.startswith('اسئلة'): continue
            m=CHX.match(nl)
            if m and len(nl)<80 and ord_of(m.group(1)):
                inline=re.sub(r'^[\d\s]+','',m.group(2)).strip()
                title=inline if len(inline)>=3 else (lines[i+1] if i+1<len(lines) else '')
                cands.append({'n':ord_of(m.group(1)),'pdf_page':d['pdf_page'],'title':title}); break
    out=[];prev=0
    for n in range(1,13):
        c=[x for x in cands if x['n']==n and x['pdf_page']>prev]
        if not c: continue
        best=min(c,key=lambda x:x['pdf_page']); out.append(best); prev=best['pdf_page']
    return out
def chunks_from(items,target=1100):
    """items: list of (pdf_page, paragraph). returns [(text,p0,p1)]"""
    out=[];buf=[];size=0
    for pg,par in items:
        if size+len(par)>target and buf:
            out.append(('\n'.join(x[1] for x in buf),buf[0][0],buf[-1][0])); buf=[];size=0
        buf.append((pg,par)); size+=len(par)
    if buf: out.append(('\n'.join(x[1] for x in buf),buf[0][0],buf[-1][0]))
    return out


import difflib
TOKEN=re.compile(r'(\d{1,2})\s*[-–—]\s*(\d{1,2})')
def strip_title(l,m):
    t=l[:m.start()]+' '+l[m.end():]
    t=t.replace('تمرين','').replace('(','').replace(')','')
    t=re.sub(r'^[\s\.\-–:،]+|[\s\.\-–:،]+$','',t)
    return re.sub(r'\s+',' ',t)
def toc_entries(pages,first_chapter_pdf,only_chapter=None,seen_init=None):
    """Ordered contents entries from pages before the first chapter.
    kind 'sec': TOC form (section-chapter); kind 'ex': (chapter-exercise)."""
    ents=[];seen=set(seen_init or []);chap_titles={}
    for d in pages:
        if first_chapter_pdf is not None and d['pdf_page']>=first_chapter_pdf: break
        for l in d['text'].split('\n'):
            l=l.strip()
            mc=re.match(r'^الفصل\s+([^\s:：=]+)\s*[:：=\-–]?\s*(.*)$',l)
            if mc and ord_of(norm(mc.group(1).replace('ى','ي'))) and mc.group(2): chap_titles.setdefault(ord_of(norm(mc.group(1).replace('ى','ي'))),re.sub(r'\s+',' ',mc.group(2)))
            m=TOKEN.search(l)
            if not m or len(l)<8: continue
            if re.search(r'\d{1,2}\s*[-–—]\s*\d{1,2}\s*[-–—]\s*\d{1,2}',l): continue   # sub-sub-sections stay inside their section
            ex='تمرين' in l
            a,b=int(m.group(1)),int(m.group(2))
            title=strip_title(l,m)
            if len(title)<3: continue
            key=('ex',a,b) if ex else ('sec',b,a)
            if only_chapter is not None and key[1]!=only_chapter: continue
            if key in seen: continue
            seen.add(key); ents.append({'kind':key[0],'chapter':key[1],'n':key[2],'title':title})
    return ents,chap_titles
def sim(a,b):
    f=lambda x: re.sub(r'[\d\.\-–—:\(\)!|\s،]+','',norm(x)).lower()
    a,b=f(a),f(b)
    if not a or not b: return 0
    full=difflib.SequenceMatcher(None,a[:len(b)+4],b).ratio()
    g=lambda x: re.sub(r'[A-Za-z]+','',x)
    aa,bb=g(a),g(b)
    ar=difflib.SequenceMatcher(None,aa[:len(bb)+4],bb).ratio() if len(bb)>=8 else 0
    return max(full,ar)
def line_score(line,ent):
    l=line
    if ent['kind']=='ex':
        nl=norm(l)
        if 'رقم التمرين' in nl:
            m=TOKEN.search(l)
            return 1.0 if m and int(m.group(1))==ent['chapter'] and int(m.group(2))==ent['n'] else 0
        if 'اسم التمرين' in nl: l=l.split(':',1)[-1] if ':' in l else l.replace('اسم التمرين','')
        else: return 0
    else:
        m=TOKEN.search(l[:14])
        if m and int(m.group(1))==ent['n'] and int(m.group(2))==ent['chapter']: return 1.0
    if len(l)>len(ent['title'])*1.8+14: return 0      # headings are short lines, not sentences that mention the title
    return sim(l,ent['title'])
def build_book(b,cfg):
    allp=load(b)
    pages=[d for d in allp if not is_ad(d)]
    chs=find_chapters(pages)
    off,agree=offset(allp)
    ents,ctit=toc_entries(pages,chs[0]['pdf_page']) if chs else ([],{})
    last_pdf=max(d['pdf_page'] for d in pages)
    have={(e['kind'],e['chapter'],e['n']) for e in ents}
    for c in chs:   # per-chapter contents listed at the start of the chapter
        near=[d for d in pages if c['pdf_page']-2<=d['pdf_page']<=c['pdf_page']+2]
        extra,_=toc_entries(near,None,only_chapter=c['n'],seen_init=have)
        for e in extra: have.add((e['kind'],e['chapter'],e['n']))
        ents+=extra
    for i,c in enumerate(chs):
        c['end_pdf']=chs[i+1]['pdf_page']-1 if i+1<len(chs) else last_pdf
        if c['n'] in ctit: c['title']=ctit[c['n']]
    byp={d['pdf_page']:d for d in pages}
    book={'offset':off,'agree':agree,'chapters':[],'unmatched':[],'toc_entries':len(ents)}
    for c in chs:
        lines=[]
        for pg in range(c['pdf_page'],c['end_pdf']+1):
            if pg in byp:
                for l in page_lines(byp[pg]):
                    l=l.strip()
                    if l or (lines and lines[-1][1]): lines.append((pg,l))
        want=[e for e in ents if e['chapter']==c['n'] and not (e['kind']=='sec' and norm(e['title']).startswith('اسئلة'))]
        anchors=[];pos=0
        for e in want:
            best=None
            for i in range(pos,len(lines)):
                if line_score(lines[i][1],e)>=0.8: best=i;break
            if best is None: book['unmatched'].append((c['n'],e['kind'],e['n'],e['title']))
            else: anchors.append((e,best)); pos=best+1
        # questions at the end of chapter
        qi=None
        for i in range(pos,len(lines)):
            if re.match(r'^اسئلة الفصل',norm(lines[i][1])): qi=i;break
        end_content=qi if qi is not None else len(lines)
        segs=[]
        if not anchors: segs=[({'kind':'sec','n':0,'title':c['title']},0,end_content)]
        else:
            if anchors[0][1]>2: segs.append(({'kind':'sec','n':0,'title':'مدخل الفصل'},0,anchors[0][1]))
            for k,(e,i0) in enumerate(anchors):
                i1=anchors[k+1][1] if k+1<len(anchors) else end_content
                segs.append((e,i0,i1))
        if qi is not None: segs.append(({'kind':'questions','n':0,'title':'أسئلة الفصل'},qi,len(lines)))
        c['sections']=[]
        for e,i0,i1 in segs:
            body=lines[i0:i1]
            if body: c['sections'].append({'kind':e['kind'],'number':e['n'],'title':e['title'],'items':body})
        book['chapters'].append(c)
    return book
