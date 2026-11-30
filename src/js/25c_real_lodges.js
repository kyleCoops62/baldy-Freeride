// REAL LODGES (11-29, Kyle's 1:1 pipeline): River Run Lodge, Seattle Ridge Lodge, the Roundhouse, Tamarack and Kentwood Lodges (Ketchum) and
// Mountain Valley Lodge (Hailey), the Sun Valley Lodge, the Limelight Hotel (Ketchum) as Blender models measured on the
// 2025 NAIP aerial (tools/blender/make_*.py, tools/blender/lodge_kit.py). Each sits at its real origin (lon/lat), seated on the terrain;
// the OpenStreetMap stand-in under it is dropped (townsInit). fp = wall outline in metres from the origin (x east, z south), written by
// tools/blender/lodges_to_game.py: trees keep out of it and the rider stops at the walls (nearBuilding). Models load in 50j_real_lodges.
const REAL_LODGES=[
  {n:'River Run Lodge',f:'river_run_lodge',lon:-114.367432,lat:43.670519,
   fp:[[-12.84,34.02],[13.83,32.62],[12.2,1.56],[21.19,1.09],[20.1,-19.68],[9.71,-19.13],[8.96,-33.51],[-14.91,-32.26],[-14.16,-17.88],[-21.74,-17.49],[-20.66,3.29],[-14.46,2.96]]},
  {n:'Seattle Ridge Lodge',f:'seattle_ridge_lodge',lon:-114.401163,lat:43.643931,
   fp:[[-23.37,9.42],[-8.09,17.72],[-2.29,7.04],[20.06,19.18],[28.36,3.9],[9.23,-6.49],[11.26,-10.21],[5.05,-13.59],[7.47,-18.06],[-0.6,-22.44],[-3.03,-17.97],[-8.0,-20.67],[-10.02,-16.94],[-18.72,-21.66],[-27.01,-6.38],[-17.57,-1.26]]},
  {n:'Roundhouse',f:'roundhouse',lon:-114.387897,lat:43.662420,
   fp:[[3.47,-6.62],[-1.73,-13.45],[-6.48,-12.55],[-16.74,-4.73],[-10.4,3.59],[-12.22,6.26],[-6.58,13.45],[-5.54,14.07],[3.74,14.08],[8.23,10.81],[10.26,0.08],[16.21,-1.1],[16.94,-2.15],[9.56,-11.26]]},
  {n:'Tamarack Lodge',f:'tamarack_lodge',lon:-114.361613,lat:43.682198,
   fp:[[-24.98,2.85],[-17.96,10.12],[-15.81,8.03],[-4.76,19.47],[0.56,14.33],[-10.48,2.89],[2.54,-9.68],[16.78,5.07],[24.98,-2.85],[3.72,-24.86]]},
  {n:'Kentwood Lodge',f:'kentwood_lodge',lon:-114.361911,lat:43.679513,
   fp:[[-34.83,1.8],[-26.81,9.55],[-14.64,-3.05],[4.37,15.31],[-7.41,27.5],[-0.2,34.46],[26.58,6.73],[0.37,-18.59],[8.61,-27.12],[0.59,-34.87]]},
  {n:'Mountain Valley Lodge',f:'mountain_valley_lodge',lon:-114.320383,lat:43.528025,
   fp:[[-23.24,0.38],[-8.07,28.54],[14.13,16.59],[16.65,21.26],[30.79,13.65],[5.56,-33.22],[-8.58,-25.6],[-1.03,-11.58]]},
  {n:'Sun Valley Lodge',f:'sun_valley_lodge',lon:-114.354420,lat:43.694849,osm:'Sun Valley Resort',
   fp:[[-61.21,-7.98],[-29.69,6.97],[-46.43,33.71],[-32.8,39.21],[-12.85,11.98],[36.57,11.98],[64.44,31.22],[72.98,21.81],[49.81,-0.93],[63.47,-26.94],[50.58,-33.25],[36.19,-4.83],[15.93,-4.83],[15.93,-25.79],[-3.61,-25.79],[-3.61,-4.83],[-10.22,-4.83],[-50.27,-26.95],[-50.27,-32.13],[-57.48,-39.34],[-68.0,-37.99],[-73.23,-24.23],[-68.06,-12.65],[-58.73,-12.65]]},
  {n:'Limelight Hotel',f:'limelight_hotel',lon:-114.362787,lat:43.678976,
   fp:[[-47.21,-1.17],[-30.04,16.0],[-3.51,-10.53],[12.09,5.07],[3.9,13.26],[19.51,28.87],[47.21,1.17],[-1.17,-47.21]]}];
for(const L of REAL_LODGES){ const [x,z]=lonlat(L.lat,L.lon); L.x=x; L.z=z; L.p=L.fp.map(q=>[x+q[0],z+q[1]]);
  L.box=[Math.min(...L.p.map(q=>q[0])),Math.min(...L.p.map(q=>q[1])),Math.max(...L.p.map(q=>q[0])),Math.max(...L.p.map(q=>q[1]))];
  L.rec=[x,0,z,1,'building']; L.r=Math.max(...L.fp.map(q=>Math.hypot(q[0],q[1])));}
// OSM stand-in to drop under a real lodge: centroid inside its walls, or (L.osm) the named OSM building within L.r of its origin, for an
// OSM outline offset from the 2025 aerial so its centroid lands just outside (Sun Valley Lodge: 0.4 m inside)
function realLodgeDrop(x,z,n){ if(realLodgeAt(x,z))return true; if(!n)return false;
  for(const L of REAL_LODGES)if(L.osm===n&&(x-L.x)**2+(z-L.z)**2<L.r*L.r)return true; return false;}
// inside a real lodge's walls (pad m outward: 0 = the walls themselves)? returns that lodge's collision record
function realLodgeAt(x,z,pad=0){ if(typeof TESTMAP!=='undefined'&&TESTMAP)return null;
  for(const L of REAL_LODGES){ if(x<L.box[0]-pad||x>L.box[2]+pad||z<L.box[1]-pad||z>L.box[3]+pad)continue; const p=L.p; let c=false;
    for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j]; if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])c=!c;}
    if(c)return L.rec;}
  return null;}
