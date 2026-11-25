#!/usr/bin/env python3
"""Test-only: copy a built baldy.html with a GPU timer (EXT_disjoint_timer_query_webgl2) around each frame's render.
Results land in window.__gpu (ms per frame). Usage: python3 tools/gpu_instrument.py in.html out.html"""
import sys
s = open(sys.argv[1]).read()
a = "  if(composer)composer.render(); else renderer.render(scene,camera);\n  renderPreview(now);"
assert a in s, 'render line'
s = s.replace(a, """  window.__R=renderer; window.__C=composer; {const gl=renderer.getContext(), X=window.__tq||(window.__tq={ext:gl.getExtension('EXT_disjoint_timer_query_webgl2'),q:[]});
   let q=null; if(X.ext){q=gl.createQuery(); gl.beginQuery(X.ext.TIME_ELAPSED_EXT,q);}
   if(composer)composer.render(); else renderer.render(scene,camera);
   if(q){gl.endQuery(X.ext.TIME_ELAPSED_EXT); X.q.push(q);}
   while(X.q.length&&gl.getQueryParameter(X.q[0],gl.QUERY_RESULT_AVAILABLE)){const r=gl.getQueryParameter(X.q[0],gl.QUERY_RESULT); gl.deleteQuery(X.q.shift()); if(!gl.getParameter(X.ext.GPU_DISJOINT_EXT))(window.__gpu=window.__gpu||[]).push(r/1e6);}}
  renderPreview(now);""", 1)
open(sys.argv[2], 'w').write(s)
