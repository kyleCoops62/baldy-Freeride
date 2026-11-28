#!/usr/bin/env python3
"""Build baldy.html from src/: page.html + style.css + js/NN_*.js (concatenated in filename order into one module).
Run from the repo root: python3 tools/build.py   (then: node --check on the extracted module is done for you)."""
import glob, os, re, subprocess, sys, tempfile
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src=os.path.join(root,'src')
page=open(os.path.join(src,'page.html')).read()
css=open(os.path.join(src,'style.css')).read().rstrip('\n')
js=''.join(open(f).read() for f in sorted(glob.glob(os.path.join(src,'js','*.js')))).rstrip('\n')
out=page.replace('/*@css*/',css,1).replace('//@js',js,1)
dst=sys.argv[1] if len(sys.argv)>1 else os.path.join(root,'baldy.html')
open(dst,'w').write(out)
m=max(re.findall(r'<script type="module">(.*?)</script>',out,re.S),key=len)
with tempfile.NamedTemporaryFile('w',suffix='.mjs',delete=False) as t: t.write(m)
r=subprocess.run(['node','--check',t.name],capture_output=True,text=True)
if r.returncode: os.unlink(t.name); print(r.stderr); sys.exit(1)
# ESLint (11-28): undefined names and same-scope use-before-define (TDZ). Runs only when installed (cd tools/lint && npm install).
lint=os.path.join(root,'tools','lint'); es=os.path.join(lint,'node_modules','.bin','eslint')
if os.path.exists(es):
    import json
    mp=os.path.join(lint,'.mod.mjs'); open(mp,'w').write(m)
    l=subprocess.run([es,'-c','eslint.config.mjs','--format','json','.mod.mjs'],capture_output=True,text=True,cwd=lint); os.unlink(mp)
    try: msgs=json.loads(l.stdout)[0]['messages']
    except Exception: msgs=[]; print('ESLint did not run:',(l.stderr or '')[:300])
    if msgs:
        starts=[]; ln=m.find(js[:120]); base=m[:ln].count('\n')+1 if ln>=0 else 1; cur=base
        for f in sorted(glob.glob(os.path.join(src,'js','*.js'))): starts.append((cur,os.path.basename(f))); cur+=open(f).read().count('\n')
        for g in msgs[:30]:
            n=g.get('line',0); fn=[q for q in starts if q[0]<=n]; fn=fn[-1] if fn else (base,'?')
            print(f"{fn[1]}:{n-fn[0]+1}: {g.get('ruleId')}: {g.get('message')}")
        os.unlink(t.name); print('ESLint found',len(msgs),'problem(s) above'); sys.exit(1)
os.unlink(t.name)
print('built',dst,len(out),'bytes, syntax OK')
subprocess.run([sys.executable,os.path.join(root,'tools','codemap.py')],capture_output=True)
