import re,json
from common import load
from build import find_chapters,is_ad,norm
H=re.compile(r'^[\(\[]?\s*(\d{1,2})\s*[-–ـ]\s*(\d{1,2})\s*[\)\]]?\s*[\.\-:]?\s*(\S.{1,80})$')
H3=re.compile(r'^[\(\[]?\s*\d{1,2}\s*[-–]\s*\d{1,2}\s*[-–]\s*\d{1,2}')
def detect(b):
    pages=[d for d in load(b) if not is_ad(d)]
    chs=find_chapters(pages)
    out=[]
    for i,c in enumerate(chs):
        end=chs[i+1]['pdf_page']-1 if i+1<len(chs) else 10**6
        last=0;seen=[]
        for d in pages:
            if not(c['pdf_page']<=d['pdf_page']<=end): continue
            for l in [x.strip() for x in d['text'].split('\n') if x.strip()]:
                if H3.match(l): continue
                m=H.match(l)
                if not m or int(m.group(1))!=c['n']:
                    m2=re.match(r'^(.{2,70}?)\s*[\(\[]?\s*(\d{1,2})\s*[-–]\s*(\d{1,2})\s*[\)\]]?\s*$',l)   # reversed (title then number)
                    if m2 and int(m2.group(3))==c['n']: m=None; n=int(m2.group(2)); t=m2.group(1)
                    else: continue
                else: n=int(m.group(2)); t=m.group(3)
                if n==last+1:
                    last=n; seen.append((c['n'],n,t.strip(),d['pdf_page']))
        out.append((c,seen))
    return out
if __name__=='__main__':
    import sys
    for b in map(int,sys.argv[1:]):
        print('#### BOOK',b)
        for c,seen in detect(b):
            print('CH',c['n'],c['title'][:40],'pdf',c['pdf_page'])
            for s in seen: print('    ',s[0],s[1],s[2][:50],'pdf',s[3])
