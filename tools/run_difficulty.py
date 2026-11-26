# Adds each run's trail-map difficulty ('d') to lines.json from OpenStreetMap piste:difficulty (world/osm.json pistes, same name,
# longest total length wins). Runs OSM leaves unrated: cat tracks ('Lane', 'Road') are easy, the rest are rated by their steepest
# sustained pitch on the Baldy DEM (baldy.png: R*256+G decimetres). Rerun after tools/lines.py.  python3 tools/run_difficulty.py
import json, math, collections
from PIL import Image
W,Hd,N=7650.63,7795.76,512
im=Image.open('baldy.png').convert('RGB'); px=im.load()
def el(x,z):
    fi=(x+W/2)/W*(N-1); fj=(z+Hd/2)/Hd*(N-1); i=min(max(int(fi),0),N-2); j=min(max(int(fj),0),N-2); a=fi-i; b=fj-j
    h=lambda i,j:(px[i,j][0]*256+px[i,j][1])/10
    return (h(i,j)*(1-a)+h(i+1,j)*a)*(1-b)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*b
O=json.load(open('world/osm.json')); L=json.load(open('lines.json'))
by=collections.defaultdict(collections.Counter)
for p in O['pistes']:
    q=p['p']; ln=sum(math.hypot(q[i+2]-q[i],q[i+3]-q[i+1]) for i in range(0,len(q)-2,2))/10
    d={'novice':'easy'}.get(p.get('d') or '',p.get('d') or '')
    if p['n'] and d: by[p['n']][d]+=ln
def pitch(r):  # steepest 60 m of fall line, degrees
    best=0
    for sg in r['segs']:
        pts=[]; 
        for a,b in zip(sg,sg[1:]):
            n=max(1,int(math.hypot(b[0]-a[0],b[1]-a[1])/10))
            for k in range(n): pts.append((a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n))
        pts.append(tuple(sg[-1]))
        for i in range(len(pts)):
            s=0
            for j in range(i+1,len(pts)):
                s+=math.hypot(pts[j][0]-pts[j-1][0],pts[j][1]-pts[j-1][1])
                if s>=60: best=max(best,math.degrees(math.atan2(el(*pts[i])-el(*pts[j]),s))); break
    return best
for r in L['runs']:
    c=by.get(r['n']); pt=pitch(r); r['pitch']=round(pt)
    if c: r['d']=c.most_common(1)[0][0]; src='osm'
    elif any(w in r['n'] for w in ('Lane','Road')): r['d']='easy'; src='cat track'
    else: r['d']='expert' if pt>38 else 'advanced' if pt>28 else 'intermediate' if pt>18 else 'easy'; src='pitch'
    print(f"{r['n']:32s} {r['k']:6s} {r['d']:13s} {src:9s} pitch {pt:4.1f}")
json.dump(L,open('lines.json','w'),separators=(',',':'))
