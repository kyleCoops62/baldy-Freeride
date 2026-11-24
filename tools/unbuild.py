#!/usr/bin/env python3
"""Reverse of build.py: split an edited baldy.html back into src/ (css + each src/js file, using each file's first line as its marker).
Use when someone (e.g. the Mac perf branch) patched baldy.html directly: python3 tools/unbuild.py [path/to/baldy.html]. Then run build.py and diff."""
import glob, os, re, sys
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
html=open(sys.argv[1] if len(sys.argv)>1 else os.path.join(root,'baldy.html')).read()
page=open(os.path.join(root,'src','page.html')).read()
pre,post=page.split('/*@css*/'); mid,tail=post.split('//@js')
a=html.index(pre)+len(pre); b=html.index(mid,a); css=html[a:b]
js_start=b+len(mid); js_end=html.rindex(tail); js=html[js_start:js_end]
files=sorted(glob.glob(os.path.join(root,'src','js','*.js')))
marks=[open(f).read().split('\n',1)[0] for f in files]
pos=[]; p=0
for m,f in zip(marks,files):
    i=js.find(m+'\n',p) if p==0 else js.find('\n'+m+'\n',p-1)
    if i<0: sys.exit('marker not found (first line changed?): '+os.path.basename(f))
    if p: i+=1
    pos.append(i); p=i+len(m)
if pos[0]!=0: sys.exit('code before first marker')
open(os.path.join(root,'src','style.css'),'w').write(css+'\n')
for k,f in enumerate(files):
    seg=js[pos[k]:pos[k+1] if k+1<len(pos) else len(js)]
    open(f,'w').write(seg if seg.endswith('\n') else seg+'\n')
print('unbuilt into',len(files),'files')
