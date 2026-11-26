# Compile GLSL ES shaders with the real Mesa compiler through GLX (ctypes, nothing to install; run under xvfb-run). usage: xvfb-run -a python3 tools/glsl_check.py shaders.json  ([{name,vs,fs}], from tests/node/mapshaders.mjs)
import ctypes as C, json, sys
X=C.CDLL('libX11.so.6'); GL=C.CDLL('libGL.so.1')
X.XOpenDisplay.restype=C.c_void_p; X.XOpenDisplay.argtypes=[C.c_char_p]
d=X.XOpenDisplay(None); assert d, 'no display'
X.XDefaultScreen.argtypes=[C.c_void_p]; scr=X.XDefaultScreen(d)
GL.glXChooseVisual.restype=C.c_void_p; GL.glXChooseVisual.argtypes=[C.c_void_p,C.c_int,C.POINTER(C.c_int)]
attrs=(C.c_int*5)(4,8,5,0,0)  # GLX_RGBA, GLX_RED_SIZE? keep simple
attrs=(C.c_int*3)(4,5,0)      # GLX_RGBA, GLX_DOUBLEBUFFER, None
vi=GL.glXChooseVisual(d,scr,attrs); assert vi,'no visual'
GL.glXCreateContext.restype=C.c_void_p; GL.glXCreateContext.argtypes=[C.c_void_p,C.c_void_p,C.c_void_p,C.c_int]
ctx=GL.glXCreateContext(d,vi,None,1); assert ctx
X.XRootWindow.restype=C.c_ulong; X.XRootWindow.argtypes=[C.c_void_p,C.c_int]
root=X.XRootWindow(d,scr)
GL.glXMakeCurrent.argtypes=[C.c_void_p,C.c_ulong,C.c_void_p]; assert GL.glXMakeCurrent(d,root,ctx)
GL.glGetString.restype=C.c_char_p
print('GL', GL.glGetString(0x1F02).decode(), '| GLSL', GL.glGetString(0x8B8C).decode())
GL.glXGetProcAddress.restype=C.c_void_p; GL.glXGetProcAddress.argtypes=[C.c_char_p]
def fn(n,res,*a): f=C.CFUNCTYPE(res,*a)(GL.glXGetProcAddress(n.encode())); return f
CreateShader=fn('glCreateShader',C.c_uint,C.c_uint); ShaderSource=fn('glShaderSource',None,C.c_uint,C.c_int,C.POINTER(C.c_char_p),C.c_void_p)
CompileShader=fn('glCompileShader',None,C.c_uint); GetShaderiv=fn('glGetShaderiv',None,C.c_uint,C.c_uint,C.POINTER(C.c_int))
GetShaderInfoLog=fn('glGetShaderInfoLog',None,C.c_uint,C.c_int,C.POINTER(C.c_int),C.c_char_p)
CreateProgram=fn('glCreateProgram',C.c_uint); Attach=fn('glAttachShader',None,C.c_uint,C.c_uint); Link=fn('glLinkProgram',None,C.c_uint)
GetProgramiv=fn('glGetProgramiv',None,C.c_uint,C.c_uint,C.POINTER(C.c_int)); GetProgramInfoLog=fn('glGetProgramInfoLog',None,C.c_uint,C.c_int,C.POINTER(C.c_int),C.c_char_p)
def comp(kind,src):
  s=CreateShader(kind); arr=(C.c_char_p*1)(src.encode()); ShaderSource(s,1,arr,None); CompileShader(s)
  ok=C.c_int(); GetShaderiv(s,0x8B81,C.byref(ok)); log=C.create_string_buffer(8192); GetShaderInfoLog(s,8192,None,log); return s,ok.value,log.value.decode()
progs=json.load(open(sys.argv[1])); bad=0
for p in progs:
  vs,vok,vl=comp(0x8B31,p['vs']); fs,fok,fl=comp(0x8B30,p['fs'])
  pr=CreateProgram(); Attach(pr,vs); Attach(pr,fs); Link(pr); lk=C.c_int(); GetProgramiv(pr,0x8B82,C.byref(lk)); ll=C.create_string_buffer(8192); GetProgramInfoLog(pr,8192,None,ll)
  ok=vok and fok and lk.value; bad+=not ok
  print(('OK  ' if ok else 'FAIL'),p['name'],'mdmask' if 'mdMask' in p['fs'] else '')
  if not ok: print(vl[:1500],fl[:1500],ll.value.decode()[:1500])
print('programs',len(progs),'failed',bad); sys.exit(1 if bad else 0)
