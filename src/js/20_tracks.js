// ski tracks: two thin grooves laid behind the skis
// Kyle 11-26 "skis carving into the snow": a carving ski now leaves a cut groove at its buried edge: a dark shadow line where the snow wall
// stands on the inside of the edge, a shaded floor under the base that fades out toward the outside, and a faint bright lip of displaced
// snow. Skids and powder keep the old soft trail. A live head segment runs from the last stored point up under the ski, so the cut shows
// right where the edge goes into the snow. Ring buffer: only the new segment's vertices are written (was every vertex each 0.45 m).
const TN=900, TQ=8, TV=TQ*4; // slots, quads per slot (per ski: trail, cut line, floor, lip), vertices per slot
const track={last:null,slot:0};
const trackGeo=new THREE.BufferGeometry();
trackGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array((TN+1)*TV*3),3)); trackGeo.setAttribute('color',new THREE.BufferAttribute(new Float32Array((TN+1)*TV*4),4));
{const idx=[];for(let q=0;q<(TN+1)*TQ;q++){const b=q*4;idx.push(b,b+1,b+2,b+1,b+3,b+2);}trackGeo.setIndex(idx);}
const trackMesh=new THREE.Mesh(trackGeo,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
trackMesh.frustumCulled=false; scene.add(trackMesh);
const TCOL={trail:new THREE.Color(0x93a9c4),cut:new THREE.Color(0x45566f),floor:new THREE.Color(0x7d90ab),lip:new THREE.Color(0xffffff)};
function trackBreak(){track.last=null;}
// one track point: boot position, sideways axis, soft-trail width, and the carve cut (e = strength, es = side of the buried edge, half = ski
// centre offset on the snow, hw = projected half base width, d = edge depth)
function trackPoint(x,z){const fx=Math.sin(S.psi), fz=Math.cos(S.psi), tilt=Math.min(1.1,Math.max(-1.1,S.visLean||0))*MAXEDGE*0.75, ed=S.carveEdge||Math.abs(tilt);
  return {x,z,rx:-fz,rz:fx,w:S.sink>0.08?0.06+S.sink*0.12:S.carving?0.018:0.03+Math.min(0.14,S.skid*0.035),
    e:Math.min(1,(S.carveEng||0)*(S.carving?1:0.35))*Math.min(2,FEEL.carveGroove), es:Math.sign(S.visLean||0)||1, half:Math.min(0.2,0.13/Math.max(0.6,Math.cos(tilt))), hw:SK.waist*0.5*Math.cos(ed), d:0.01*FEEL.carveDepth};}
// write segment a->b into slot q
function trackSeg(q,a,b){const P=trackGeo.attributes.position.array, C=trackGeo.attributes.color.array; let v=q*TV;
  // one quad across the track: lo/hi = sideways offsets (m) along each point's right axis, col, alpha at the lo and hi side, st = strength per point
  const quad=(lo,hi,col,alo,ahi,st)=>{for(const p of [a,b])for(const [o,al] of [[lo(p),alo],[hi(p),ahi]]){const x=p.x+p.rx*o, z=p.z+p.rz*o, i3=v*3, i4=v*4;
    P[i3]=x; P[i3+1]=Hdisp(x,z)+0.015; P[i3+2]=z; C[i4]=col.r; C[i4+1]=col.g; C[i4+2]=col.b; C[i4+3]=al*st(p); v++;}};
  const soft=p=>1-Math.min(1,p.e), cut=p=>p.e;
  for(const sd of [-1,1]){const E=p=>sd*p.half+p.es*p.hw; // the buried edge of this ski
    quad(p=>sd*p.half-p.w,p=>sd*p.half+p.w,TCOL.trail,0.32,0.32,soft); // old soft trail, fades out as the edge locks into a carve
    quad(p=>E(p),p=>E(p)+p.es*(0.008+0.35*p.d),TCOL.cut,0.62,0.4,cut); // shadowed wall of the cut, just inside the edge
    quad(p=>E(p)-p.es*p.hw*2,p=>E(p),TCOL.floor,0,0.42,cut); // floor under the base: shaded at the edge, fading toward the outside
    quad(p=>E(p)-p.es*(p.hw*2+0.025),p=>E(p)-p.es*p.hw*2,TCOL.lip,0,0.3,cut);} // displaced snow just outside the cut
  const ps=trackGeo.attributes.position, cs=trackGeo.attributes.color; ps.addUpdateRange(q*TV*3,TV*3); cs.addUpdateRange(q*TV*4,TV*4); ps.needsUpdate=cs.needsUpdate=true;}
function trackClear(q){const cs=trackGeo.attributes.color, C=cs.array; for(let i=q*TV*4+3;i<(q+1)*TV*4;i+=4)C[i]=0; cs.addUpdateRange(q*TV*4,TV*4); cs.needsUpdate=true;}
function updateTracks(){
  if(!S.ground||S.crashed){if(track.last){trackBreak(); trackClear(TN);}return;}
  const p=S.pos, cur=trackPoint(p.x,p.z);
  if(!track.last||Math.hypot(p.x-track.last.x,p.z-track.last.z)>=0.45){if(track.last){trackSeg(track.slot,track.last,cur); track.slot=(track.slot+1)%TN;} track.last=cur;}
  // live head: last stored point -> under the ski toward its tip while carving (the ski hides most of it; the cut shows where the edge enters)
  const ext=0.55*Math.min(1,cur.e); trackSeg(TN,track.last,trackPoint(p.x+Math.sin(S.psi)*ext,p.z+Math.cos(S.psi)*ext));
}
