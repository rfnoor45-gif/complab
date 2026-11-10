# Verifies every claim of the 3D labs (parts3d_src, cpu3d_src, hw3d_src) against the OCR of its printed page. Exit 1 on any failure.
import json,re,sys
from build import norm
import parts3d_src as P, cpu3d_src as Cc, hw3d_src as H
SL={'تجميع الحاسوب (الصف الأول)':3,'صيانة الحاسوب (الصف الثالث)':2,'صيانة الحاسوب (الصف الثاني)':9,'المعالجات الدقيقة (الصف الثالث)':1}
def N(s):
    s=norm(s).replace('ى','ي').replace('ة','ه').lower(); return re.sub(r'[^0-9a-zء-ي]+','',s)
pages={}
def pg(b):
    if b not in pages: pages[b]={}; [pages[b].__setitem__(d['pdf_page']-2,N(d['text'])) for d in map(json.loads,open(f"{__import__('os').environ.get('OCR_DIR','ocr')}/b{b}.jsonl"))]
    return pages[b]
fails=0;tot=0
for name,lst in [('parts3d',P.CLAIMS),('cpu3d',getattr(Cc,'CLAIMS',[]))]+[('hw3d',x) for x in H.ALL]:
    for c in lst:
        if 'anchors' not in c: continue
        tot+=1; b=SL.get(c['book']); 
        if b is None: print('UNKNOWN BOOK',c['id'],c['book']); fails+=1; continue
        t=pg(b).get(c['page'],''); bad=[a for a in c['anchors'] if N(a) not in t]
        if bad: fails+=1; print('FAIL',name,c['id'],'p',c['page'],bad)
print(f'3D claims verified {tot-fails}/{tot}'); sys.exit(1 if fails else 0)
