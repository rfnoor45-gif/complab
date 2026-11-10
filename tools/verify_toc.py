import re,json,sys
from common import load
from build import sim,page_lines,norm,is_ad
from toc_data import parse,TOC
OFF=2
def locate(pages,e,ref_pdf,span=2):
    best=(0,None,None)
    for pdf in range(ref_pdf-span,ref_pdf+span+1):
        d=pages.get(pdf)
        if not d: continue
        for i,l in enumerate(page_lines(d)):
            l=l.strip()
            if len(l)<3 or len(l)>len(e['title'])*2+25: continue
            s=sim(l,e['title'])
            # numeric heading token bonus
            if e['kind']=='sec' and re.search(r'(^|\D)%d\s*[-–]\s*%d(\D|$)|(^|\D)%d\s*[-–]\s*%d(\D|$)'%(e['ch'],e['n'],e['n'],e['ch']),l[:16]): s=max(s,0.5)+0.3
            if s>best[0]: best=(s,pdf,i)
    return best
if __name__=='__main__':
    for b in map(int,sys.argv[1:]):
        pages={d['pdf_page']:d for d in load(b)}
        ents=[e for e in parse(b) if e['kind']!='questions']
        bad=[];ok=0
        for e in ents:
            s,pdf,i=locate(pages,e,e['page']+OFF)
            if s>=0.7 and pdf is not None and abs(pdf-(e['page']+OFF))<=1: ok+=1
            else: bad.append((e['ch'],e.get('n'),e['title'][:40],e['page'],round(s,2),pdf))
        qs=[e for e in parse(b) if e['kind']=='questions']; qok=0;qbad=[]
        for q in qs:
            found=False
            for pdf in range(q['page']+OFF-1,q['page']+OFF+2):
                d=pages.get(pdf)
                if d and any('اسئلة' in norm(l) and 'الفصل' in norm(l) for l in d['text'].split('\n')): found=True
            qok+=found; 
            if not found: qbad.append((q['ch'],q['page']))
        print(f'BOOK {b}: titles ok {ok}/{len(ents)}  questions ok {qok}/{len(qs)}')
        for x in bad: print('   ?',x)
        if qbad: print('   Q?',qbad)
