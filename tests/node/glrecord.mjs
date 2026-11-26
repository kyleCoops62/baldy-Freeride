// A recording stand-in for a WebGL2 context: lets a real THREE.WebGLRenderer run in node and hands back every shader
// it builds (full source, as the GPU would get it), so tools/glsl_check.py can compile them with Mesa. No drawing happens.
export function recordingGL(){
  const consts=new Map(); let next=0x8000; const C=name=>{if(!consts.has(name))consts.set(name,next++); return consts.get(name);};
  if(typeof globalThis.WebGL2RenderingContext==='undefined')globalThis.WebGL2RenderingContext=class WebGL2RenderingContext{};
  const shaders=[], progs=[]; const P=Object.assign(new globalThis.WebGL2RenderingContext(),{
    getContextAttributes:()=>({alpha:true,antialias:false,depth:true,stencil:false,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'default'}),
    getExtension:n=>/color_buffer_float|texture_float_linear|anisotropic|clip_control|lose_context/.test(n)?{TEXTURE_MAX_ANISOTROPY_EXT:C('TMA'),MAX_TEXTURE_MAX_ANISOTROPY_EXT:C('MTMA'),loseContext(){}}:null,
    getSupportedExtensions:()=>[],
    getShaderPrecisionFormat:()=>({precision:23,rangeMin:127,rangeMax:127}),
    getParameter(p){ const n=[...consts].find(([k,v])=>v===p)?.[0]||'';
      if(n==='VERSION')return 'WebGL 2.0'; if(n==='SHADING_LANGUAGE_VERSION')return 'WebGL GLSL ES 3.00'; if(/VIEWPORT|SCISSOR_BOX/.test(n))return new Int32Array([0,0,1,1]);
      if(/^MAX_/.test(n))return n==='MAX_TEXTURE_SIZE'?8192:n==='MAX_SAMPLES'?4:n==='MAX_VERTEX_UNIFORM_VECTORS'?1024:n==='MAX_FRAGMENT_UNIFORM_VECTORS'?1024:16; if(n==='COLOR_CLEAR_VALUE')return new Float32Array(4); return 0;},
    createShader:t=>{const s={t,src:''}; shaders.push(s); return s;}, shaderSource:(s,src)=>{s.src=src;},
    createProgram:()=>{const p={sh:[]}; progs.push(p); return p;}, attachShader:(p,s)=>p.sh.push(s),
    getProgramParameter:(p,k)=>k===C('LINK_STATUS')?true:0, getShaderParameter:()=>true, getProgramInfoLog:()=>'', getShaderInfoLog:()=>'',
    getUniformLocation:()=>({}), getAttribLocation:()=>-1, checkFramebufferStatus:()=>C('FRAMEBUFFER_COMPLETE'), isContextLost:()=>false, getError:()=>0,
  });
  const gl=new Proxy(P,{get(t,k){ if(k in t)return t[k]; if(typeof k==='string'&&/^[A-Z0-9_]+$/.test(k))return C(k); if(typeof k==='string')return t[k]=()=>({}); }});
  const canvas={width:1,height:1,style:{},addEventListener(){},removeEventListener(){},getContext:()=>gl,setAttribute(){}};
  const list=()=>progs.filter(p=>p.sh.length===2).map((p,i)=>{const vs=p.sh.find(s=>s.t===C('VERTEX_SHADER')), fs=p.sh.find(s=>s.t===C('FRAGMENT_SHADER')); return {vs:vs.src,fs:fs.src};});
  return {gl,canvas,list};
}
