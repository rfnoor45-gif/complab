import re,json,sys
from common import load
from build import norm
from modules_src import MODULES
BOOKS={'المعالجات الدقيقة (الصف الثالث)':1,'مختبر وشبكات الإنترنت (الصف الثالث)':4,'التصميم المنطقي (الصف الثاني)':7}
def N(s):
    s=norm(s).replace('ى','ي').replace('ة','ه').lower()
    return re.sub(r'[^0-9a-zء-ي]+','',s)
def run(write=None):
    pages={b:{d['pdf_page']:N(d['text']) for d in load(b)} for b in set(BOOKS.values())}
    fails=0;total=0;out={}
    for m in MODULES:
        for c in m['claims']:
            total+=1
            b=BOOKS[c['book']]; res=[]
            if c['verify']=='ocr':
                for a in c['anchors']:
                    na=N(a); hit=[p-2 for p in range(1,400) if p in pages[b] and any(p-2==pg for pg in c['pages']) and na in pages[b][p]]
                    res.append((a,bool(hit)))
                ok=all(r for _,r in res) and bool(res)
            else: ok=bool(c.get('note')); res=[('visual',ok)]
            c['verified']=ok
            if not ok: fails+=1; print('FAIL',m['id'],c['id'],'p',c['pages'],[a for a,r in res if not r])
    print(f'claims verified {total-fails}/{total}')
    return fails
if __name__=='__main__': sys.exit(1 if run() else 0)
