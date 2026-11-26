// ---------- snow height: H() is the surface you ride (terrain + park + features + editor), Hb() the bare DEM, normals, lat/lon ----------
function groundY(x,z,sinkMax=1.2){const h=H(x,z), lo=Hb(x,z)-0.45; return h-Math.min(sinkMax,Math.max(0,h-lo))*0.8-0.1;}
function H(x,z){
  let h=Hb(x,z)+RES(x,z);
  const cw=ctAt(x,z); if(cw>0)h+=(CT.h-h)*cw; // graded cat tracks (13_cat_tracks)
  h=rvCarve(x,z,h); // river channels (13_rivers)
  {const rw=rdAt(x,z); if(rw>0)h+=(RD.h-h)*rw;} // plowed streets lie flat (25_towns)
  const gr=GROOM(x,z), bumpRun=Math.max(0,1-Math.abs(gr-0.5)/0.22), groomed=Math.max(0,(gr-0.6)/0.4);
  const m=Math.max(MOG(x,z),bumpRun)*(1-groomed); if(m>0.02)h+=m*0.26*TER.moguls*(vnoise(x/4.2+3.3,z/4.2-8.1)*2-1);
  const st=stA?STYPE(x,z):0; if(st===2)h+=0.07*TER.sastrugi*Math.sin(x*1.9+z*0.7+vnoise(x/6,z/6)*4); // sastrugi ridges
  return pipeH(x,z,h+parkH(x,z)+FEAT(x,z))+editH(x,z); // a superpipe replaces the snow it sits on (14_superpipe)
}
// fine wind ripples: drawn but too small to steer the skier
function fineSnow(x,z){const gr=GROOM(x,z), k=gr>0.6?0.15:0.5+1.3*(1-Math.min(1,gr*2));return TER.ripples*k*(0.05*vnoise(x/2.6,z/2.6)+0.025*vnoise(x/1.1+7.1,z/0.8-3.3));}
function Hb(x,z){
  if(WLD.on){const wb=inB(x,z)?edgeW(x,z,-W/2,-Hd/2,W/2,Hd/2):0; if(wb>=1)return HbB(x,z); const h=regHb(x,z); return wb>0?h+(HbB(x,z)-h)*wb:h;}
  return HbB(x,z);}
function HbB(x,z){
  let gx=(x+W/2)/DX, gz=(z+Hd/2)/DZ;
  gx=Math.min(Math.max(gx,0),N-1.001); gz=Math.min(Math.max(gz,0),N-1.001);
  const i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,k=j*N+i;
  const a=hgt[k],b=hgt[k+1],c=hgt[k+N],e=hgt[k+N+1];
  return (a*(1-fx)+b*fx)*(1-fz)+(c*(1-fx)+e*fx)*fz;
}
function COV(x,z){
  if(WLD.on&&!inB(x,z))return worldForest(x,z);
  let gx=(x+W/2)/DX, gz=(z+Hd/2)/DZ;
  gx=Math.min(Math.max(gx,0),N-1.001); gz=Math.min(Math.max(gz,0),N-1.001);
  const i=gx|0,j=gz|0,fx=gx-i,fz=gz-j,k=j*N+i;
  return (cov[k]*(1-fx)+cov[k+1]*fx)*(1-fz)+(cov[k+N]*(1-fx)+cov[k+N+1]*fx)*fz;
}
const _n=new THREE.Vector3();
function normalAt(x,z,out=_n,e=3){
  if(PIPE.list.length&&pipeNormal(x,z,out,e))return out;
  const hx=(H(x+e,z)-H(x-e,z))/(2*e), hz=(H(x,z+e)-H(x,z-e))/(2*e);
  return out.set(-hx,1,-hz).normalize();
}
function lonlat(lat,lon){return [ (lon-DEM.lon0)/(DEM.lon1-DEM.lon0)*W-W/2, (DEM.lat1-lat)/(DEM.lat1-DEM.lat0)*Hd-Hd/2 ];}
