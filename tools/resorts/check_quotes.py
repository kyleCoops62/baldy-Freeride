#!/usr/bin/env python3
"""Check that each evidence_*.json quote really appears on the page it cites (run where those sites are reachable: the Mac).
Usage: python3 tools/resorts/check_quotes.py   -> resorts/sources/quotecheck.json (FOUND / not on page / ERR / pdf per quote)."""
import json, glob, os, re, sys, html, urllib.request, unicodedata
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "resorts", "sources")
def norm(s):
    s = unicodedata.normalize('NFKC', html.unescape(re.sub(r'<[^>]+>', ' ', s)))
    s = s.replace(' ', ' ').replace('’', "'").replace('“', '"').replace('”', '"').replace('«','"').replace('»','"')
    return re.sub(r'\s+', ' ', s).lower()
cache = {}
def page(u):
    if u in cache: return cache[u]
    try:
        r = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0'}), timeout=25)
        b = r.read(3_000_000); t = 'pdf' if b[:4] == b'%PDF' else norm(b.decode('utf-8', 'replace'))
    except Exception as e:
        t = 'ERR ' + str(e)[:60]
    cache[u] = t; return t
out = {}
for f in sorted(glob.glob(os.path.join(SRC, "evidence_*.json"))):
    for r in json.load(open(f)):
        res = {}
        for q, uk in (('license_quote', 'license_url'), ('resolution_quote', 'resolution_url'), ('date_quote', 'resolution_url'), ('date_quote', 'coverage_url')):
            if not r.get(q) or not r.get(uk): continue
            t = page(r[uk])
            if t.startswith('ERR') or t == 'pdf': res.setdefault(q, t[:40]); continue
            parts = [p.strip(' "\'[].…') for p in re.split(r'\[\.\.\.\]|\.\.\.|…|\|| / ', r[q])]
            parts = [norm(p) for p in parts if len(p.strip()) > 12]
            # a quote may be prefixed with 'Publisher: "..."' - test the inner quoted strings too
            inner = [norm(m) for m in re.findall(r'"([^"]{15,})"', r[q])]
            cands = inner or parts
            ok = any(c[:80] in t for c in cands)
            if res.get(q) != 'FOUND': res[q] = 'FOUND' if ok else 'not on page'
        out[r['area']] = res
        print(r['area'][:34].ljust(34), res, flush=True)
json.dump(out, open(os.path.join(SRC, 'quotecheck.json'), 'w'), indent=1)
