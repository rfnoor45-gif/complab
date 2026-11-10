#!/usr/bin/env python3
"""Builds mobile/assets/content/challenges.json from the already-ingested book text and the curated 3D/lab data.
Nothing here is invented: every challenge carries `source` = {book, page, quote} where `quote` is a verbatim sentence/claim from the book data.
Origins (shown to the student):
  book_quiz       curated multiple-choice questions (answer verified against the page)               -> mcq
  book_exercise   the book's own end-of-chapter exercises: fill-in-the-blank resolved from the book text,
                  and open questions ("س1: عرف ...") paired with the closest book passage            -> fill / open
  generated       built mechanically from clean book sentences (cloze / true-false); the explanation always quotes the book
  curated_lab     built from verified 3D-lab / simulation data (ordering, matching, locate-in-3D)
Run: python3 build_challenges.py   (deterministic: same input -> same ids, so student progress survives regeneration)
"""
import hashlib, json, random, re, collections, sys
from common import *

c = load(); subj = {s['id']: s for s in c['subjects']}; byslug = {s['slug']: s for s in c['subjects']}
chap = {x['id']: x for x in c['chapters']}; lessons = {l['id']: l for l in c['lessons']}
books = {b['slug']: b for b in c['books']}
M3 = json.load(open(A + 'models3d.json'))['models']; MODS = json.load(open(A + 'modules.json'))['modules']
QZ = json.load(open(A + 'quizzes.json'))['questions']
rng = random.Random(20261106)
items = []
def cid(kind, *parts): return 'c_' + hashlib.sha1('|'.join([kind] + [str(p) for p in parts]).encode()).hexdigest()[:10]
XP = {1: 5, 2: 10, 3: 15}; TIMER = {1: 30, 2: 45, 3: 60}
def add(**k):
    k['xp'] = XP[k['diff']]; k['timer'] = TIMER[k['diff']]
    lid = k.get('lessonId'); l = lessons.get(lid) if lid else None
    if l: k['chapterId'] = l['chapterId']; k['subjectId'] = l['subjectId']
    k['subjectId'] = k.get('subjectId') or byslug[k['bookSlug']]['id']
    if not k.get('chapterId') and k.get('page') is not None:      # items tied to a page but not to a lesson: chapter by page range
        ch = [x for x in c['chapters'] if x['subjectId'] == k['subjectId'] and x['pageStart'] is not None and x['pageStart'] <= k['page'] <= (x['pageEnd'] or x['pageStart'])]
        if ch: k['chapterId'] = ch[0]['id']
    k['gradeId'] = subj[k['subjectId']]['gradeId']
    items.append(k)

def lesson_for_page(slug, page):
    sid = byslug[slug]['id']; best = None
    for l in c['lessons']:
        if l['subjectId'] == sid and l['kind'] == 'sec' and l['pages'][0] <= page <= l['pages'][1]:
            if best is None or (l['pages'][1] - l['pages'][0]) < (best['pages'][1] - best['pages'][0]): best = l
    return best

# ---------------- corpus: clean sentences per book ----------------
S = collections.defaultdict(list)
for l in c['lessons']:
    if l['kind'] != 'sec': continue
    slug = subj[l['subjectId']]['slug']
    for b in l['blocks']:
        for s in sentences(b['t']):
            if sentence_quality(s): S[slug].append({'t': s, 'lesson': l['id'], 'page': b['p'][0], 'n': norm(s)})
STOP = set(norm(w) for w in 'هذا هذه ذلك التي الذي الذين التى على الى عن في من مع بين كل بعد قبل عند حيث لكن ثم قد كان كانت يكون تكون يتم تتم فقط جدا اكثر اقل اخرى اخر آخر بعض عدة نفس هناك هنالك ايضا أيضا لذلك كما اذا إذا اذ ان إن أن او أو لا ما هل ولا وهو وهي وقد وفي ومن وعلى والى وان وكذلك بحيث حتى مثل غير دون خلال عبر لدى'.split())
def stem(w):
    w = norm(w.strip('()[]«»",،:؛.-–'))
    return re.sub('^(وال|بال|كال|فال|لل|ال)', '', w)
def content_tokens(s):
    out = []
    for t in s.split(' '):
        t0 = t.strip('()[]«»",،:؛.-–')
        if AR.match(DIAC.sub('', t0)) and len(t0) >= 4 and norm(t0) not in STOP: out.append(t0)
    return out
LEX = {}; COOC = {}
for slug, ss in S.items():
    df = collections.Counter(); co = collections.defaultdict(set)
    for i, x in enumerate(ss):
        st = set(stem(t) for t in content_tokens(x['t']))
        for w in st: df[w] += 1; co[w].add(i)
    n = len(ss)
    LEX[slug] = {w: d for w, d in df.items() if 3 <= d <= max(8, 0.06 * n) and len(w) >= 4}
    COOC[slug] = co
def distractors(slug, sent, ans, k=3):
    """terms of the same book, same shape as the answer, that do not co-occur with the sentence's other words"""
    me = stem(ans); ctx = set(stem(t) for t in content_tokens(sent['t'])) - {me}
    definite = norm(ans).startswith('ال')
    pool = [w for w in LEX[slug] if w != me and w not in ctx and abs(len(w) - len(me)) <= 3]
    rng.shuffle(pool); good = []
    for w in pool:
        sents_w = COOC[slug][w]
        overl = sum(1 for t in ctx if len(COOC[slug].get(t, set()) & sents_w) > 0)
        if overl <= max(1, len(ctx) // 4): good.append(w)
        if len(good) == k: break
    if len(good) < k: return None
    # surface forms: use a real surface form from the book for each distractor, with the same definiteness as the answer
    surf = {}
    for x in S[slug]:
        for t in content_tokens(x['t']):
            s_ = stem(t)
            if s_ in good and s_ not in surf and (norm(t).startswith('ال') == definite): surf[s_] = t.strip('()[]«»",،:؛.-–')
    if len(surf) < k:
        return None
    return [surf[w] for w in good]

# ---------------- 1) curated quizzes ----------------
for q in QZ:
    l = lessons.get(q['lessonId'])
    opts = q['options']
    add(type='mcq', origin='book_quiz', bookSlug=q['bookSlug'], lessonId=q['lessonId'], page=q['page'], diff=2, stem=q['stem'], options=opts, answer=q['answer'],
        explanation=q['explanation'], source={'book': q['source']['book'], 'page': q['source']['page'], 'quote': q['explanation'].replace('الكتاب: ', '')}, id=cid('quiz', q['id']))

# ---------------- 2) definitions the book states ("X هو/هي/عبارة عن ...") -> choose the term for the definition ----------------
DEF = re.compile(r'^(?P<term>[\u0621-\u064a][\u0621-\u064a ()A-Za-z\-]{2,34}?)\s+(?P<cop>هو|هي|عبارة عن|يعرف بأنه|تعرف بأنها|يسمى|تسمى)\s+(?P<rest>.{25,}?)$')
BADSTART = re.compile(r'^(و|ف|ا |ان |إن |أن |كما|اذن|إذن|ولكن|لكن|ببساطة|ثم|بل|هذا|هذه|ذلك|تلك|يعد|تعد|ما |مما|كل |وهي|وهو|هي |هو )')
defs = collections.defaultdict(list)
for slug, ss in S.items():
    for x in ss:
        m = DEF.match(x['t'])
        if not m: continue
        term = clean_ws(m.group('term')); rest = m.group('rest').strip()
        if BADSTART.match(norm(term)) or len(term.split()) > 3 or len(rest.split()) < 6 or not sentence_quality(rest + ' .'): continue
        if re.search(r'(الشكل|الجدول|الصفحة|الاتي|التالي|الآتي|الاتية|الأتي)', rest): continue
        if rest.rstrip().endswith(':'): continue
        defs[slug].append((term, rest, x))
for slug, ds_ in defs.items():
    seen = set()
    ds_ = [d for d in ds_ if not (norm(d[0]) in seen or seen.add(norm(d[0])))]
    if len(ds_) < 4: continue
    for term, rest, x in ds_[:12]:
        others = [d[0] for d in ds_ if norm(d[0]) != norm(term)]; rng.shuffle(others)
        opts = [term] + others[:3]; rng.shuffle(opts)
        add(type='mcq', origin='generated', bookSlug=slug, lessonId=x['lesson'], page=x['page'], diff=2, stem='ما المصطلح الذي يعرّفه الكتاب بأنه: «' + rest + '»؟', options=opts, answer=opts.index(term),
            explanation='الجملة في الكتاب: «' + x['t'] + '»', source={'book': books[slug]['title'], 'page': x['page'], 'quote': x['t']}, id=cid('def', slug, x['t']))

# ---------------- 3) book exercises ----------------
QSPLIT = re.compile(r'(?:^|\s)س\s*\d{1,2}\s*[:/\]]')
BLANK = re.compile(r'[.…·]{3,}|\.\s?\.\s?\.')
def sent_index(slug):
    return S[slug]
def find_sentence(slug, frag_norm_tokens, need=3):
    """sentence containing the exact normalized token run"""
    for x in S[slug]:
        toks = [stem(t) for t in x['t'].split(' ')]
        for i in range(len(toks) - need + 1):
            if toks[i:i + need] == frag_norm_tokens[:need]: return x, i
    return None
ex_fill = collections.Counter(); seen_open = set()
for l in c['lessons']:
    if l['kind'] not in ('questions', 'ex'): continue
    slug = subj[l['subjectId']]['slug']
    txt = ' \n '.join(b['t'] for b in l['blocks'])
    # questions are either "س1/ ..." items or lines starting with ":" (some books drop the numbering) — split on both and on the question mark
    pieces = re.split(r'\sس\s*\d{1,2}\s*[:/\]]|\n\s*:|[؟?]', txt)
    for seg in pieces:
        seg = clean_ws(seg).lstrip(': ').strip()
        q = re.sub(r'^(?:\d+\s*[-.)(]\s*)', '', seg)
        q = re.split(r'\sس\s*\d', q)[0].strip(); q = re.sub(r'\s*\d+\s*$', '', q)
        if 12 <= len(q) <= 140 and re.match(r'^(عرف|عرّف|ما |ماذا|ماهي|ما هو|ما هي|وضح|اشرح|عدد|اذكر|علل|لماذا|كيف|قارن)', q) and sentence_quality(q + ' .'):
            if re.search(r'(اذكرها|عددها|صفها|اشرحها|وضحها|منها|عنها|فيها|عليها|بينها|اذكرهم|عددهم)(\s|$|؟)', q): continue
            key = (slug, norm(q))
            if key in seen_open: continue
            seen_open.add(key)
            add(type='open', origin='book_exercise', bookSlug=slug, lessonId=None, chapterId=l['chapterId'], subjectId=l['subjectId'], page=l['pages'][0], diff=2 if re.match(r'^(عرف|عرّف|ما |ماذا|ماهي|عدد|اذكر)', q) else 3,
                stem=q + '؟' if not q.endswith(('؟', '.', ':')) else q, source={'book': books[slug]['title'], 'page': l['pages'][0], 'quote': '', 'exercise': l['title'] + ' — ص ' + str(l['pages'][0])}, id=cid('exopen', slug, q), needsRef=True)

# practical tasks from the same exercise pages ("شغّل برنامج ... ثم أنشئ ...") -> applied self-check challenges (no passage needed: the task itself is the book's)
for l in c['lessons']:
    if l['kind'] not in ('questions',): continue
    slug = subj[l['subjectId']]['slug']
    txt = ' \n '.join(b['t'] for b in l['blocks'])
    for seg in re.split(r'\sس\s*\d{1,2}\s*[:/\]]|\n\s*:|\n', txt):
        q = clean_ws(re.sub(r'^(?:\d+\s*[-.)(]\s*)', '', clean_ws(seg).lstrip(': ')))
        if 25 <= len(q) <= 170 and re.match(r'^(شغل|شغّل|أنشئ|انشئ|انشأ|افتح|نفذ|نفّذ|أدخل|ادخل|صمم|صمّم|اكتب|قم )', q) and sentence_quality(q.rstrip('.') + ' .') and not re.search(r'\d{3,}', q) and not re.search(r'(الجدول|مبين|الشكل|الآتي|الاتي|Wee|[A-Za-z]{3,}\s[A-Za-z]{2,}\s)', q):
            key = (slug, norm(q))
            if key in seen_open: continue
            seen_open.add(key)
            add(type='task', origin='book_exercise', bookSlug=slug, lessonId=None, chapterId=l['chapterId'], subjectId=l['subjectId'], page=l['pages'][0], diff=3, stem=q,
                source={'book': books[slug]['title'], 'page': l['pages'][0], 'quote': q, 'exercise': l['title'] + ' — ص ' + str(l['pages'][0])}, id=cid('extask', slug, q))

# ---------------- 4) curated lab data: ordering / matching / locate in 3D ----------------
def claim_src(claims, ids):
    cl = [claims[i] for i in ids if i in claims]
    return cl[0] if cl else None
def lesson_of_claim(slug, cl):
    l = lesson_for_page(slug, cl['page']); return l['id'] if l else None
for m in M3:
    slug = m['book_slug']
    for fid, f in (m.get('flows') or {}).items():
        labels = [st['label'] for st in f['steps']]
        cl = claim_src(m['claims'], [x for st in f['steps'] for x in st['claims']])
        if len(labels) >= 3 and cl:
            add(type='order', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl), page=cl['page'], diff=2 if len(labels) <= 4 else 3, stem='رتّب مراحل «' + f['title'] + '» من الأولى إلى الأخيرة', items=labels, 
                explanation='الترتيب الصحيح: ' + ' ← '.join(labels), source={'book': cl['book'], 'page': cl['page'], 'quote': cl['text']}, id=cid('order', m['id'], fid), model=m['id'])
for md in MODS:
    slug = md['book_slug']
    if md['id'] == 'cpu_cycle':
        labels = [st['label'] for st in md['steps']][:5]; cl = md['claims'].get('cy_two')
        if cl and len(labels) >= 4:
            add(type='order', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl), page=cl['page'], diff=3, stem='رتّب أطوار دورة التعليمة كما في الكتاب (من T0)', items=labels,
                explanation='الترتيب الصحيح: ' + ' ← '.join(labels), source={'book': cl['book'], 'page': cl['page'], 'quote': cl['text']}, id=cid('order', 'cpu_cycle'))
    if md['id'] == 'osi_layers':
        cl = md['claims'].get('osi_def'); lay = sorted(md['layers'], key=lambda x: -x['n'])
        if cl:
            add(type='order', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl), page=cl['page'], diff=2, stem='رتّب طبقات نموذج OSI من الطبقة السابعة إلى الأولى', items=[x['ar'] for x in lay],
                explanation='من السابعة إلى الأولى: ' + ' ← '.join(x['ar'] for x in lay), source={'book': cl['book'], 'page': cl['page'], 'quote': cl['text']}, id=cid('order', 'osi'))
for m in M3:
    slug = m['book_slug']
    for lvid, lv in m['levels'].items():
        pts = [p for p in lv['parts'] if p.get('fn') and claim_src(m['claims'], p['fn'])]
        for p in pts:
            cl = claim_src(m['claims'], p['fn'])
            if len(cl['text']) > 220: continue
            add(type='locate3d', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl), page=cl['page'], diff=2, stem='ابحث في المجسّم عن القطعة التي يصفها الكتاب: «' + cl['text'] + '»',
                model=m['id'], level=lvid, target=p['id'], answerLabel=p['ar'], explanation='القطعة هي «' + p['ar'] + '». ' + 'الكتاب: ' + cl['text'], source={'book': cl['book'], 'page': cl['page'], 'quote': cl['text']}, id=cid('loc', m['id'], lvid, p['id']))
        if len(pts) >= 4:
            for k in range(0, min(len(pts), 8) - 3, 4):
                grp = pts[k:k + 4]; pr = []
                for p in grp:
                    cl = claim_src(m['claims'], p['fn']); t = cl['text']
                    first = re.split(r'(?<=[.؟!،])\s', t)[0]
                    pr.append([p['ar'], first if len(first) <= 130 else t[:127] + '…', cl['page']])
                cl0 = claim_src(m['claims'], grp[0]['fn'])
                add(type='match', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl0), page=cl0['page'], diff=3, stem='طابق كل جزء مع وصفه من الكتاب (' + lv['title'] + ')', pairs=[[a, b] for a, b, _ in pr],
                    explanation='؛ '.join(a + ': ' + b for a, b, _ in pr), source={'book': cl0['book'], 'page': cl0['page'], 'quote': cl0['text']}, id=cid('match', m['id'], lvid, k), model=m['id'])

# ---------------- 5) cloze + true/false from the verified 3D-lab claims (part name blanked; distractors = other parts of the same model) ----------------
def base_name(ar): return clean_ws(re.sub(r'\(.*?\)', '', ar))
tf_cnt = collections.Counter()
for m in M3:
    slug = m['book_slug']; allp = [(lv, p) for lv in m['levels'].values() for p in lv['parts']]
    for lvid, lv in m['levels'].items():
        for p in lv['parts']:
            cl = claim_src(m['claims'], p.get('fn') or [])
            if not cl or len(cl['text']) > 210: continue
            nm = base_name(p['ar'])
            if len(nm) < 4 or cl['text'].count(nm) != 1: continue
            others = [base_name(q['ar']) for _, q in allp if q['id'] != p['id'] and base_name(q['ar']) != nm and base_name(q['ar']) not in cl['text'] and len(base_name(q['ar'])) >= 4]
            others = list(dict.fromkeys(others)); rng.shuffle(others)
            if len(others) < 3: continue
            blank = cl['text'].replace(nm, '＿＿＿＿')
            opts = [nm] + others[:3]; rng.shuffle(opts)
            add(type='fill', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl), page=cl['page'], diff=2, stem=blank, options=opts, answer=opts.index(nm),
                explanation='الكتاب: ' + cl['text'], source={'book': cl['book'], 'page': cl['page'], 'quote': cl['text']}, id=cid('claimfill', m['id'], lvid, p['id']))
            if tf_cnt[m['id']] < 6:
                tf_cnt[m['id']] += 1
                if tf_cnt[m['id']] % 2:
                    add(type='tf', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl), page=cl['page'], diff=1, stem=cl['text'], answer=True,
                        explanation='العبارة صحيحة وهي من الكتاب (ص ' + str(cl['page']) + ').', source={'book': cl['book'], 'page': cl['page'], 'quote': cl['text']}, id=cid('claimtf', m['id'], lvid, p['id'], 1))
                else:
                    fake = cl['text'].replace(nm, others[0])
                    add(type='tf', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl), page=cl['page'], diff=2, stem=fake, answer=False,
                        explanation='العبارة خاطئة: الكتاب يذكر «' + nm + '» لا «' + others[0] + '». النص الصحيح: ' + cl['text'], source={'book': cl['book'], 'page': cl['page'], 'quote': cl['text']}, id=cid('claimtf', m['id'], lvid, p['id'], 0))

# ---------------- 6) logic gates: outputs are COMPUTED from the gate definitions (always correct); IC numbers come from verified book claims ----------------
FN = {'NOT': lambda a, b=0: 1 - a, 'AND': lambda a, b: a & b, 'OR': lambda a, b: a | b, 'XOR': lambda a, b: a ^ b, 'NOR': lambda a, b: 1 - (a | b), 'NAND': lambda a, b: 1 - (a & b), 'XNOR': lambda a, b: 1 - (a ^ b)}
for md in MODS:
    if md['id'] != 'logic_gates': continue
    slug = md['book_slug']; cls = md['claims']
    for g in md['gates']:
        cl = cls.get(g['claim'])
        if not cl: continue
        combos = [(0,), (1,)] if g['inputs'] == 1 else [(0, 1), (1, 1), (0, 0), (1, 0)]
        for k, cb in enumerate(combos[:2] if g['inputs'] == 2 else combos):
            out = FN[g['id']](*cb)
            cond = ' و'.join(f"{n}={v}" for n, v in zip('AB', cb))
            table = '؛ '.join(f"{'،'.join(str(v) for v in c_)} ← {FN[g['id']](*c_)}" for c_ in ([(0,), (1,)] if g['inputs'] == 1 else [(0,0),(0,1),(1,0),(1,1)]))
            add(type='mcq', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl), page=cl['page'], diff=1 if g['inputs'] == 1 else 2, stem=f"ما ناتج بوابة {g['name']} ({g['ar']}) عندما {cond}؟", options=['0', '1'], answer=out,
                explanation=f"جدول الحقيقة لبوابة {g['name']} (المدخلات ← الناتج): {table}.", source={'book': cl['book'], 'page': cl['page'], 'quote': cl['text']}, id=cid('gate', g['id'], cb))
    ics = [(g, cls.get(g['ic_claim'])) for g in md['gates'] if g.get('ic') and cls.get(g.get('ic_claim'))]
    if len(ics) >= 4:
        cl0 = ics[0][1]
        add(type='match', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl0), page=cl0['page'], diff=3, stem='طابق كل بوابة منطقية مع رقم الدائرة المتكاملة التي تحتويها',
            pairs=[[g['name'], g['ic']] for g, _ in ics[:5]], explanation='؛ '.join(f"{g['name']}: {g['ic']}" for g, _ in ics), source={'book': cl0['book'], 'page': cl0['page'], 'quote': cl0['text']}, id=cid('match', 'gate-ic'))
        for g, cl in ics[:4]:
            others = [x['ic'] for x, _ in ics if x['id'] != g['id']]; rng.shuffle(others); opts = [g['ic']] + others[:3]; rng.shuffle(opts)
            add(type='mcq', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl), page=cl['page'], diff=2, stem=f"أي دائرة متكاملة تحتوي بوابات {g['name']}؟", options=opts, answer=opts.index(g['ic']),
                explanation='الكتاب: ' + cl['text'], source={'book': cl['book'], 'page': cl['page'], 'quote': cl['text']}, id=cid('gateic', g['id']))
for md in MODS:
    if md['id'] == 'osi_layers':
        cl = md['claims'].get('osi_def'); slug = md['book_slug']
        if cl:
            for n in (1, 4, 7, 3):
                L_ = next(x for x in md['layers'] if x['n'] == n); others = [x['ar'] for x in md['layers'] if x['n'] != n]; rng.shuffle(others); opts = [L_['ar']] + others[:3]; rng.shuffle(opts)
                add(type='mcq', origin='curated_lab', bookSlug=slug, lessonId=lesson_of_claim(slug, cl), page=cl['page'], diff=2, stem=f'ما اسم الطبقة رقم {n} في نموذج OSI؟', options=opts, answer=opts.index(L_['ar']),
                    explanation=f"الطبقة {n} هي {L_['ar']} ({L_['en']}).", source={'book': cl['book'], 'page': cl['page'], 'quote': cl['text']}, id=cid('osi', n))

# ---------------- write draft (open questions are completed/filtered by verify_open.mjs) ----------------
for it in items:
    it.setdefault('lessonId', None)
out = {'schema': 1, 'items': items}
json.dump(out, open('/tmp/challenges_draft.json', 'w'), ensure_ascii=False)
cnt = collections.Counter((it['bookSlug'], it['type'], it['origin']) for it in items)
print(len(items), 'draft items')
byb = collections.defaultdict(collections.Counter)
for it in items: byb[it['bookSlug']][it['type']] += 1
for b, cn in byb.items(): print(b, dict(cn))
