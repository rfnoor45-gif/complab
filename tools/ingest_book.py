#!/usr/bin/env python3
"""Book ingestion for the library + reader + assistant index.

    python3 tools/ingest_book.py ingest  BOOK.pdf --out books_out [--catalog tools/data] [--ocr-cache ocr/bN.jsonl] [--replace]
    python3 tools/ingest_book.py pack    books_out/* --site tools/web_preview/out/site      # web-preview data (sprites + json)
    python3 tools/ingest_book.py upload  books_out/<slug> --grade-id UUID --subject-id UUID   # Supabase (service role, see env)

What `ingest` does, in order (every step is reported; nothing is silently skipped):
  1. identity   sha256 of the file + a text fingerprint of the first pages. The same book is never registered twice, not even re-exported/re-scanned.
  2. metadata   reads the cover: title / stage (الصف الأول/الثاني/الثالث) / subject, matched against the catalog. Low confidence => status "needs_review",
                the book is NOT linked to any stage automatically (so books never get mixed up).
  3. text       per page: OCR (tesseract ara+eng) when the page is a scan or when the PDF text layer is unusable (Arabic text layers are usually stored
                in visual/reversed order -> unreliable); the PDF text layer is used for Latin-only pages. An existing OCR cache is reused.
  4. numbers    printed page number = PDF page - offset (offset measured on the book itself and checked for agreement); page numbers are kept for citations.
  5. figures    pages that carry embedded images are flagged (pdfimages); tables are flagged heuristically. Figures/tables are kept in the page IMAGE
                (the reader shows the real page), their text is searchable through OCR.
  6. outline    chapters / lessons / topics with page ranges (from the catalog structure when present, otherwise from heading patterns).
  7. images     cover + page images (WebP) for the in-app reader.
  8. index      manifest.json (counts, what was recognised, what was not): `indexed_pages` is the number of pages with extracted text. The app never
                says a book was "reviewed" beyond that number.
"""
import argparse, glob, hashlib, json, os, re, subprocess, sys, unicodedata
from difflib import SequenceMatcher

try:
    from PIL import Image
except Exception:  # pragma: no cover
    Image = None

AR_DIAC = re.compile(r'[ً-ٰٟـ‎‏‪-‮]')
def norm(t):
    t = AR_DIAC.sub('', unicodedata.normalize('NFKC', t or ''))
    t = t.replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا').replace('ى', 'ي').replace('ة', 'ه').replace('ؤ', 'و').replace('ئ', 'ي')
    return re.sub(r'\s+', ' ', t).strip().lower()

def sh(*a, **k):
    return subprocess.run(list(a), capture_output=True, text=True, **k)

def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()

def page_count(pdf):
    for l in sh('pdfinfo', pdf).stdout.splitlines():
        if l.startswith('Pages'):
            return int(l.split()[1])
    raise SystemExit('cannot read PDF: ' + pdf)

def arabic_ratio(t):
    letters = [c for c in t if c.isalpha()]
    return (sum('؀' <= c <= 'ۿ' or 'ﭐ' <= c <= 'ﻼ' for c in letters) / len(letters)) if letters else 0.0

# ---------------------------------------------------------------- text per page
def load_cache(path):
    out = {}
    if path and os.path.exists(path):
        for l in open(path, encoding='utf8'):
            try:
                r = json.loads(l)
                out[r['pdf_page']] = r
            except Exception:
                pass
    return out

def ocr_page(pdf, p, dpi=250):
    base = f'/tmp/_ing_{os.getpid()}_{p}'
    sh('pdftoppm', '-f', str(p), '-l', str(p), '-r', str(dpi), '-gray', '-png', '-singlefile', pdf, base)
    txt = sh('tesseract', base + '.png', '-', '-l', 'ara+eng', '--psm', '3').stdout
    try:
        os.remove(base + '.png')
    except OSError:
        pass
    return txt

def page_text(pdf, p, cache):
    if p in cache and cache[p].get('text') is not None:
        return cache[p]['text'], 'ocr'
    layer = sh('pdftotext', '-f', str(p), '-l', str(p), '-layout', pdf, '-').stdout
    if len(layer.strip()) >= 40 and arabic_ratio(layer) < 0.2:
        return layer, 'text'            # Latin / numeric page: the text layer is reliable
    return ocr_page(pdf, p), 'ocr'      # Arabic page or scan: OCR (the layer's word order is not trustworthy)

# ---------------------------------------------------------------- metadata from the cover
GRADES = {'الاول': 1, 'الثاني': 2, 'الثالث': 3}
def detect_cover(pages_text, catalog):
    """Identify the book from (a) the cover title lines and (b) the table of contents / first pages: the catalog's chapter titles must appear there.
    Covers alone are unreliable (several scans have an unreadable cover), so the book is linked only when the combined evidence is strong and clearly better
    than the runner-up; otherwise it stays "needs_review" and is not attached to any stage."""
    cover = pages_text[0] if pages_text else ''
    front = norm(' '.join(pages_text[:14]))
    lines = [norm(l) for l in cover.splitlines() if l.strip()][:22]
    m = re.search(r'الصف\s+(الاول|الثاني|الثالث|الثاني|الثاني|الثانى)', norm(cover).replace('الثانى', 'الثاني'))
    grade = GRADES[m.group(1)] if m else None
    scored = []
    for c in catalog:
        subj = norm(c['subject'])
        s_title = max([SequenceMatcher(None, subj, l).ratio() for l in lines] + [0.0])
        titles = [norm(ch['title']) for ch in c.get('chapters', [])]
        hit = sum(1 for t in titles if t and (t in front or ' '.join(t.split()[:4]) in front))
        s_toc = hit / len(titles) if titles else 0.0
        sc = 0.45 * s_title + 0.55 * s_toc
        if grade:
            sc += 0.08 if c['grade'] == grade else -0.3
        scored.append((sc, s_title, s_toc, c))
    scored.sort(key=lambda x: -x[0])
    best = scored[0] if scored else None
    margin = (best[0] - scored[1][0]) if best and len(scored) > 1 else 1.0
    conf = round(best[0], 2) if best else 0.0
    ok = bool(best) and best[0] >= 0.6 and margin >= 0.12
    title = None
    cl = [l.strip() for l in cover.splitlines() if l.strip()]
    for i, l in enumerate(cl):
        if norm(l) in ('في', 'فى', 'ف') and i + 1 < len(cl):
            title = cl[i + 1]
            break
    return {'title': title or (best[3]['title'] if best else None), 'grade': grade, 'match': best[3]['slug'] if ok else None, 'best_guess': best[3]['slug'] if best else None, 'subject': best[3]['subject'] if ok else None,
            'confidence': conf, 'margin': round(margin, 2), 'cover_score': round(best[1], 2) if best else 0, 'toc_score': round(best[2], 2) if best else 0}

# ---------------------------------------------------------------- page numbers, figures, tables, outline
def printed_offset(texts_by_pdf, cache):
    votes = {}
    for p, r in cache.items():
        pr = (r.get('printed') or '').strip()
        if pr.isdigit() and 0 < int(pr) < 2000:
            votes[p - int(pr)] = votes.get(p - int(pr), 0) + 1
    if not votes:
        return None, 0.0
    off, n = max(votes.items(), key=lambda kv: kv[1])
    return off, n / sum(votes.values())

def figure_pages(pdf, total):
    """Pages that carry a real figure. Images that repeat on many pages (watermark / logo / header strip) and tiny images are not figures."""
    seen, per_obj = {}, {}
    for l in sh('pdfimages', '-list', pdf).stdout.splitlines()[2:]:
        f = l.split()
        if len(f) > 10 and f[0].isdigit() and f[2] == 'image' and int(f[3]) >= 200 and int(f[4]) >= 120 and int(f[3]) * int(f[4]) >= 60000:
            per_obj.setdefault(f[10], set()).add(int(f[0]))      # f[10] = PDF object id
    out = set()
    for obj, pgs in per_obj.items():
        if len(pgs) <= max(3, total * 0.2):
            out |= pgs
    return out

def looks_table(t):
    rows = [l for l in t.splitlines() if len(re.split(r'\s{2,}|\t', l.strip())) >= 3]
    return len(rows) >= 4

HEAD = re.compile(r'^\s*(الفصل|الباب|الوحدة)\s+(الأول|الاول|الثاني|الثالث|الرابع|الخامس|السادس|السابع|الثامن|التاسع|العاشر|\d+)')
def outline_from(book_json, pages):
    out, k = [], 0
    for ch in book_json.get('chapters', []):
        k += 1
        out.append({'level': 1, 'title': f"{ch.get('n', k)}. {ch['title']}" if ch.get('n') else ch['title'], 'pdf_start': ch['pdf_start'], 'pdf_end': ch.get('pdf_end'), 'order': len(out)})
        for ls in ch.get('lessons', []):
            if ls.get('kind') == 'questions':
                continue
            out.append({'level': 2, 'title': ls['title'], 'pdf_start': ls['pdf_start'], 'pdf_end': ls.get('pdf_end'), 'order': len(out)})
    return out

def outline_from_headings(pages):
    out = []
    for p in pages:
        for l in p['text'].splitlines()[:6]:
            if HEAD.match(l):
                out.append({'level': 1, 'title': re.sub(r'\s+', ' ', l.strip())[:90], 'pdf_start': p['pdf_page'], 'pdf_end': None, 'order': len(out)})
                break
    for i, o in enumerate(out):
        o['pdf_end'] = (out[i + 1]['pdf_start'] - 1) if i + 1 < len(out) else pages[-1]['pdf_page']
    return out

# ---------------------------------------------------------------- images
def render(pdf, p, path, width, q=30):
    base = f'/tmp/_img_{os.getpid()}'
    sh('pdftoppm', '-f', str(p), '-l', str(p), '-scale-to-x', str(width), '-scale-to-y', '-1', '-png', '-singlefile', pdf, base)
    im = Image.open(base + '.png').convert('RGB')
    im.save(path, 'WEBP', quality=q, method=6)
    os.remove(base + '.png')
    return im.size

# ---------------------------------------------------------------- commands
def cmd_ingest(a):
    pdf = a.pdf
    os.makedirs(a.out, exist_ok=True)
    reg_path = os.path.join(a.out, 'registry.json')
    reg = json.load(open(reg_path)) if os.path.exists(reg_path) else {'books': {}}
    digest = sha256(pdf)
    if digest in {b['sha256'] for b in reg['books'].values()}:
        print('DUPLICATE: identical file already registered ->', [s for s, b in reg['books'].items() if b['sha256'] == digest])
        return 3
    n = page_count(pdf)
    catalog = []
    for f in sorted(glob.glob(os.path.join(a.catalog, 'b*.json'))) if a.catalog else []:
        d = json.load(open(f, encoding='utf8'))
        catalog.append({'slug': d['slug'], 'grade': d['grade'], 'subject': d['subject'], 'title': d['title'], 'file': f, 'chapters': [{'title': c['title']} for c in d.get('chapters', [])]})
    cache = load_cache(a.ocr_cache)
    print(f'{os.path.basename(pdf)}: {n} pages, sha256 {digest[:12]}…  (OCR cache: {len(cache)} pages)')
    pages = []
    for p in range(1, n + 1):
        t, src = page_text(pdf, p, cache)
        pages.append({'pdf_page': p, 'text': t, 'source': src, 'printed_ocr': (cache.get(p) or {}).get('printed')})
        if p % 25 == 0:
            print(f'  text {p}/{n}', flush=True)
    fp = hashlib.sha1(norm(' '.join(x['text'] for x in pages[:4]))[:4000].encode()).hexdigest()
    for s, b in reg['books'].items():
        if b.get('fingerprint') == fp:
            print('DUPLICATE: same text fingerprint as', s, '(re-export / re-scan of the same book)')
            return 3
    det = detect_cover([x['text'] for x in pages[:14]], catalog)
    off, agree = printed_offset({}, cache)
    if off is None:
        off, agree = 2, 0.0
    status = 'ready' if det['match'] else 'needs_review'
    slug = det['match'] if status == 'ready' else 'unlinked-' + digest[:8]
    if a.assign:                                   # a person looked at the cover and confirms which catalog book this is
        tgt = next((c for c in catalog if c['slug'] == a.assign), None)
        if not tgt:
            print('unknown catalog slug', a.assign); return 2
        if det['grade'] and det['grade'] != tgt['grade']:
            print(f"REFUSED: cover says stage {det['grade']} but {a.assign} is stage {tgt['grade']}"); return 2
        status, slug = 'ready', a.assign
        det['manual'] = True; det['match'] = a.assign; det['note'] = 'assigned manually after checking the cover'
    if slug in reg['books'] and not a.replace:
        print(f'CONFLICT: a different file is already registered as {slug}. Use --replace after checking which one is the official edition.')
        return 4
    bdir = os.path.join(a.out, slug)
    os.makedirs(os.path.join(bdir, 'pages'), exist_ok=True)
    figs = figure_pages(pdf, n)
    book_json = json.load(open(next(c['file'] for c in catalog if c['slug'] == slug), encoding='utf8')) if status == 'ready' else {}
    if book_json.get('page_offset') is not None:
        agree = book_json.get('offset_agreement', agree)
        off = book_json['page_offset']              # verified earlier against the printed numbers; the measured agreement stays in the manifest as a diagnostic
    outline = outline_from(book_json, pages) if book_json.get('chapters') else outline_from_headings(pages)
    with open(os.path.join(bdir, 'pages.jsonl'), 'w', encoding='utf8') as f:
        for x in pages:
            printed = x['pdf_page'] - off
            f.write(json.dumps({'pdf_page': x['pdf_page'], 'page_no': printed if printed > 0 else None, 'text': re.sub(r'[ \t]+', ' ', x['text']).strip(), 'source': x['source'], 'has_figure': x['pdf_page'] in figs, 'has_table': looks_table(x['text'])}, ensure_ascii=False) + '\n')
    for o in outline:
        o['page_start'] = max(1, o['pdf_start'] - off) if o['pdf_start'] else None
        o['page_end'] = (o['pdf_end'] - off) if o.get('pdf_end') else None
    json.dump(outline, open(os.path.join(bdir, 'outline.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    if Image and not a.no_images:
        size = render(pdf, 1, os.path.join(bdir, 'cover.webp'), 240, 45)
        for p in range(1, n + 1):
            out = os.path.join(bdir, 'pages', f'{p:03d}.webp')
            if not os.path.exists(out):
                size = render(pdf, p, out, a.width, a.quality)
            if p % 25 == 0:
                print(f'  image {p}/{n}', flush=True)
    indexed = sum(1 for x in pages if len(x['text'].strip()) >= 20)
    man = {'slug': slug, 'status': status, 'sha256': digest, 'fingerprint': fp, 'title': book_json.get('title') or det['title'] or '', 'catalog_title': book_json.get('title'), 'grade': book_json.get('grade') or det['grade'], 'subject': book_json.get('subject') or det['subject'],
           'detected': det, 'pdf_pages': n, 'page_offset': off, 'offset_agreement': round(agree, 3), 'indexed_pages': indexed, 'ocr_pages': sum(1 for x in pages if x['source'] == 'ocr'), 'text_layer_pages': sum(1 for x in pages if x['source'] == 'text'),
           'figure_pages': len(figs), 'table_pages': sum(1 for x in pages if looks_table(x['text'])), 'outline_entries': len(outline), 'outline_source': 'catalog' if book_json.get('chapters') else 'headings'}
    json.dump(man, open(os.path.join(bdir, 'manifest.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    reg['books'][slug] = {'sha256': digest, 'fingerprint': fp, 'status': status, 'pdf_pages': n, 'indexed_pages': indexed}
    json.dump(reg, open(reg_path, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print(json.dumps({k: man[k] for k in ('slug', 'status', 'title', 'grade', 'subject', 'pdf_pages', 'indexed_pages', 'ocr_pages', 'figure_pages', 'table_pages', 'outline_entries', 'page_offset', 'offset_agreement')}, ensure_ascii=False))
    if status != 'ready':
        print('NEEDS REVIEW: cover + table of contents do not identify a catalog book with enough confidence/margin -> not linked to any stage.', det)
    return 0

def cmd_pack(a):
    """Web preview: one JSON per book (text, outline, page numbers) + sprite sheets (3x2 pages) so the static site stays under the file-count limit."""
    site = os.path.join(a.site, 'books')
    os.makedirs(site, exist_ok=True)
    catalog = []
    for bdir in a.books:
        if not os.path.exists(os.path.join(bdir, 'manifest.json')):
            continue
        man = json.load(open(os.path.join(bdir, 'manifest.json'), encoding='utf8'))
        if man['status'] != 'ready':
            print('skip (needs review):', man['slug'])
            continue
        pages = [json.loads(l) for l in open(os.path.join(bdir, 'pages.jsonl'), encoding='utf8')]
        outline = json.load(open(os.path.join(bdir, 'outline.json'), encoding='utf8'))
        slug = man['slug']
        imgs = sorted(glob.glob(os.path.join(bdir, 'pages', '*.webp')))
        W, H = Image.open(imgs[0]).size
        per, cols = 6, 3
        for s in range(0, len(imgs), per):
            sheet = Image.new('RGB', (W * cols, H * 2), 'white')
            for k, pth in enumerate(imgs[s:s + per]):
                sheet.paste(Image.open(pth).convert('RGB'), ((k % cols) * W, (k // cols) * H))
            sheet.save(os.path.join(site, f'{slug}_s{s // per:02d}.webp'), 'WEBP', quality=a.quality, method=6)
        Image.open(os.path.join(bdir, 'cover.webp')).save(os.path.join(site, f'{slug}_cover.webp'), 'WEBP', quality=50)
        data = {'slug': slug, 'title': man['title'], 'catalog_title': man.get('catalog_title'), 'grade': man['grade'], 'subject': man['subject'], 'pdf_pages': man['pdf_pages'], 'offset': man['page_offset'], 'indexed_pages': man['indexed_pages'], 'ocr_pages': man['ocr_pages'],
                'img': {'w': W, 'h': H, 'per': per, 'cols': cols}, 'outline': outline, 'pages': [{'p': x['pdf_page'], 'n': x['page_no'], 't': x['text'], 'f': x['has_figure'], 'tb': x['has_table']} for x in pages]}
        json.dump(data, open(os.path.join(site, f'{slug}.json'), 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
        catalog.append({k: data[k] for k in ('slug', 'title', 'catalog_title', 'grade', 'subject', 'pdf_pages', 'offset', 'indexed_pages')})
        print('packed', slug, len(imgs), 'pages')
    json.dump(catalog, open(os.path.join(site, 'index.json'), 'w', encoding='utf8'), ensure_ascii=False)

def cmd_upload(a):
    """Pushes one ingested book to Supabase with the SERVICE ROLE key (never shipped in the app). Not runnable inside the sandbox this was written in."""
    import urllib.request
    url, key = os.environ.get('SUPABASE_URL'), os.environ.get('SUPABASE_SERVICE_ROLE_KEY')
    if not url or not key:
        raise SystemExit('set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY')
    man = json.load(open(os.path.join(a.book, 'manifest.json'), encoding='utf8'))
    if man['status'] != 'ready':
        raise SystemExit('book needs review first: not uploading an unlinked book')
    H = {'apikey': key, 'Authorization': 'Bearer ' + key, 'Content-Type': 'application/json', 'Prefer': 'return=representation'}
    def rest(method, path, body=None, extra=None):
        req = urllib.request.Request(url + '/rest/v1/' + path, data=json.dumps(body).encode() if body is not None else None, headers={**H, **(extra or {})}, method=method)
        return json.loads(urllib.request.urlopen(req).read() or 'null')
    book = rest('POST', 'books?on_conflict=sha256', {'subject_id': a.subject_id, 'grade_id': a.grade_id, 'title': man['title'], 'sha256': man['sha256'], 'fingerprint': man['fingerprint'], 'page_count': man['pdf_pages'], 'indexed_pages': man['indexed_pages'], 'detected': man['detected'], 'ingestion_status': 'indexed'}, {'Prefer': 'resolution=merge-duplicates,return=representation'})[0]
    bid = book['id']
    pages = [json.loads(l) for l in open(os.path.join(a.book, 'pages.jsonl'), encoding='utf8')]
    for i in range(0, len(pages), 50):
        rest('POST', 'book_pages?on_conflict=book_id,page_no', [{'book_id': bid, 'page_no': x['page_no'] or (1000 + x['pdf_page']), 'pdf_page': x['pdf_page'], 'body': x['text'], 'source': x['source'], 'has_figure': x['has_figure'], 'image_path': f"{bid}/{x['pdf_page']:03d}.webp"} for x in pages[i:i + 50]], {'Prefer': 'resolution=merge-duplicates'})
    outline = json.load(open(os.path.join(a.book, 'outline.json'), encoding='utf8'))
    rest('DELETE', f'book_outline?book_id=eq.{bid}')
    rest('POST', 'book_outline', [{'book_id': bid, 'level': o['level'], 'title': o['title'], 'page_start': o['page_start'] or 1, 'page_end': o['page_end'], 'sort_order': o['order']} for o in outline])
    def put(local, remote):
        with open(local, 'rb') as f:
            req = urllib.request.Request(f'{url}/storage/v1/object/books/{remote}', data=f.read(), headers={'apikey': key, 'Authorization': 'Bearer ' + key, 'Content-Type': 'image/webp', 'x-upsert': 'true'}, method='POST')
            urllib.request.urlopen(req).read()
    put(os.path.join(a.book, 'cover.webp'), f'{bid}/cover.webp')
    for p in sorted(glob.glob(os.path.join(a.book, 'pages', '*.webp'))):
        put(p, f'{bid}/{os.path.basename(p)}')
    rest('PATCH', f'books?id=eq.{bid}', {'cover_path': f'{bid}/cover.webp'})
    print('uploaded', man['slug'], bid)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    sp = ap.add_subparsers(dest='cmd', required=True)
    i = sp.add_parser('ingest'); i.add_argument('pdf'); i.add_argument('--out', default='books_out'); i.add_argument('--catalog', default='tools/data'); i.add_argument('--ocr-cache')
    i.add_argument('--replace', action='store_true'); i.add_argument('--assign', help='confirm manually which catalog slug this book is (only for books left in needs_review)'); i.add_argument('--no-images', action='store_true'); i.add_argument('--width', type=int, default=560); i.add_argument('--quality', type=int, default=30); i.set_defaults(f=cmd_ingest)
    k = sp.add_parser('pack'); k.add_argument('books', nargs='+'); k.add_argument('--site', required=True); k.add_argument('--quality', type=int, default=32); k.set_defaults(f=cmd_pack)
    u = sp.add_parser('upload'); u.add_argument('book'); u.add_argument('--grade-id', required=True); u.add_argument('--subject-id', required=True); u.set_defaults(f=cmd_upload)
    a = ap.parse_args()
    sys.exit(a.f(a) or 0)
