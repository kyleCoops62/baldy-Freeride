// ---------- seeded rail gardens: bottom of Lower College and the top of Upper College (Saddle) ----------
function seedRails(){if(ED.railSeeded||!LINES||!LINES.runs)return; const add=(run,atTop,label)=>{const r=LINES.runs.find(q=>q.n===run); if(!r)return;
    const sg=r.segs.reduce((a,b)=>b.length>a.length?b:a,r.segs[0]); if(!sg||sg.length<4)return; const n=sg.length;
    const set=atTop?[3,5,7,9,11,13]:[n-14,n-12,n-10,n-8,n-6,n-4]; const kinds=atTop?[4,0,5,1,3,2]:[0,4,1,5,2,6];
    set.forEach((ix,k)=>{const i=Math.max(1,Math.min(n-2,ix)), a=sg[i-1], b=sg[i+1]; const rot=Math.atan2(b[0]-a[0],b[1]-a[1]), side=(k%2?1:-1)*6;
      const c=Math.cos(rot), s2=Math.sin(rot); ED.objs.push({id:ED.nextId++,t:'rail',x:sg[i][0]+c*side,z:sg[i][1]-s2*side,rot,name:label+' '+RAIL_NAMES[kinds[k]],p:Object.assign(edDefaults('rail'),{kind:kinds[k]})});});};
  add('Lower College',false,'College'); add('Upper College',true,'Saddle'); ED.railSeeded=true; edRebuildAll(); edSave();}
