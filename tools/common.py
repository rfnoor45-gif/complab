import json,re,unicodedata,statistics
BIDI=re.compile('[‎‏‪-‮⁦-⁩]')
def clean(t):
    t=unicodedata.normalize('NFKC',t)
    t=BIDI.sub('',t).replace('ی','ي').replace('ک','ك')
    t=re.sub(r'[ \t]+',' ',t)
    t=re.sub(r'\n{3,}','\n\n',t)
    return t.strip()
def load(b):
    pages=[json.loads(l) for l in open(f'ocr/b{b}.jsonl')]
    pages.sort(key=lambda d:d['pdf_page'])
    for d in pages: d['text']=clean(d['text'])
    return pages
def offset(pages):
    diffs=[d['pdf_page']-int(d['printed']) for d in pages if d['printed'].isdigit() and 1<=int(d['printed'])<=400]
    if not diffs: return None,0
    m=statistics.mode(diffs); return m,sum(1 for x in diffs if x==m)/len(diffs)
