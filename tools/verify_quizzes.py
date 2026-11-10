import re,sys
from common import load
from verify_modules import N
from quizzes_src import QUIZ
pages={b:{d['pdf_page']:N(d['text']) for d in load(b)} for b in {q['bnum'] for q in QUIZ}}
bad=0
for i,q in enumerate(QUIZ):
    assert len(q['options'])==4 and 0<=q['answer']<4
    for a in q['anchors']:
        if not any(pg+2 in pages[q['bnum']] and N(a) in pages[q['bnum']][pg+2] for pg in q['pages']):
            bad+=1; print('FAIL q',i,q['book'],'p',q['pages'],a)
print('quiz questions',len(QUIZ),'anchor failures',bad)
sys.exit(1 if bad else 0)
