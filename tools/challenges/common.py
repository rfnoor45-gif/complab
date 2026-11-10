import os as _os
"""Shared helpers for the challenge generator: Arabic normalisation, sentence extraction, quality filters.
Every generated challenge keeps a verbatim source sentence + page so it can be checked against the book."""
import re, json, collections
A = _os.path.abspath(_os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', '..', 'mobile', 'assets', 'content')) + '/'
DIAC = re.compile('[ً-ٰۖ-ۭـ]')
def norm(t):
    t = DIAC.sub('', t)
    t = re.sub('[أإآٱ]', 'ا', t).replace('ى', 'ي').replace('ة', 'ه')
    return t.lower()
AR = re.compile(r'^[ء-ي]+$')
def clean_ws(t): return re.sub(r'\s+', ' ', t).strip()

def sentences(block_text):
    """split a page block into candidate sentences (verbatim, only whitespace collapsed)."""
    t = block_text.replace('\n', ' ')
    parts = re.split(r'(?<=[.؟!:؛])\s+| [•*»«]\s*|\s[vV]\s|\s+[-–]\s+(?=[ء-ي])', t)
    return [clean_ws(p) for p in parts if p and len(p.strip()) > 20]

LATIN_OK = re.compile(r'^\(?[A-Za-z][A-Za-z0-9\-/+.]{0,14}\)?$')
def tokens(s): return s.split(' ')
def sentence_quality(s):
    """strict OCR-noise filter: keep only sentences that read as clean Arabic prose."""
    toks = [t.strip('()[]«»",،:؛.-–') for t in tokens(s)]
    toks = [t for t in toks if t]
    if not (6 <= len(toks) <= 26): return False
    good = 0
    for t in toks:
        if AR.match(DIAC.sub('', t)) and 1 <= len(t) <= 16: good += 1
        elif LATIN_OK.match(t) or re.match(r'^[0-9][0-9.,/-]*$', t): good += 0.6
    if good / len(toks) < 0.9: return False
    if re.search(r'[=<>_|~^\\{}@#$%&*]', s): return False
    if re.search(r'(.)\1{3,}', s): return False
    bad = sum(1 for t in toks if len(t) == 1 and t not in 'وبلكف')
    if bad > 1: return False
    return True

def load():
    c = json.load(open(A + 'curriculum.json'))
    return c
