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
r=subprocess.run(['node','--check',t.name],capture_output=True,text=True); os.unlink(t.name)
if r.returncode: print(r.stderr); sys.exit(1)
print('built',dst,len(out),'bytes, syntax OK')
subprocess.run([sys.executable,os.path.join(root,'tools','codemap.py')],capture_output=True)
