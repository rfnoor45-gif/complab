from common import *
c=load(); subj={s['id']:s for s in c['subjects']}; chap={x['id']:x for x in c['chapters']}
DEF = re.compile(r'^(?P<term>[ء-ي][ء-ي ()A-Za-z\-]{2,38}?)\s+(?P<cop>هو|هي|هما|عبارة عن|تعرف بأنها|تعرف بانها|يعرف بأنه|يعرف بانه|تسمى|يسمى|تعد|يعد)\s+(?P<rest>.{20,}?)$')
stats=collections.Counter(); samples=[]
for l in c['lessons']:
    if l['kind']!='sec': continue
    slug=subj[l['subjectId']]['slug']
    for b in l['blocks']:
        for s in sentences(b['t']):
            stats['sent']+=1
            if not sentence_quality(s): continue
            stats['clean']+=1
            m=DEF.match(s)
            if m and len(m.group('term').split())<=4:
                stats['def']+=1; samples.append((slug,b['p'][0],m.group('term'),m.group('cop'),m.group('rest')))
print(stats)
import random; random.seed(1)
for x in random.sample(samples,min(25,len(samples))): print(x)
print(collections.Counter(x[0] for x in samples))
