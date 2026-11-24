import json,re,numpy as np
L=np.load('dem/lidar4m.npy'); RH,RW=L.shape
lat0,lat1,lon0,lon1=43.635,43.705,-114.45,-114.355; W,Hd=7650.63,7795.76
def xz(lon,lat): return ((lon-lon0)/(lon1-lon0)*W-W/2, (lat1-lat)/(lat1-lat0)*Hd-Hd/2)
def el(x,z):
    i=int((x+W/2)/W*(RW-1)); j=int((z+Hd/2)/Hd*(RH-1))
    return float(L[min(max(j,0),RH-1),min(max(i,0),RW-1)])
d=json.load(open('dem/pistes_raw.json'))
runs={}
for p in d:
    pts=[tuple(map(float,s.split())) for s in re.findall(r'-?\d+\.\d+ -?\d+\.\d+',p['wkt'])]
    seg=[xz(*q) for q in pts]
    if el(*seg[0])<el(*seg[-1]): seg=seg[::-1]
    runs.setdefault(p['name'] or '',[]).append(seg)
out=[]
for n,segs in runs.items():
    if not n or n=='Sun Valley - Bald Mountain': continue
    segs.sort(key=lambda s:-el(*s[0]))
    pts=[q for s in segs for q in s]
    top=max(pts,key=lambda q:el(*q)); bot=min(pts,key=lambda q:el(*q))
    kind='bowl' if 'Bowl' in n else 'chute' if 'Chute' in n else 'glade' if ('Trees' in n or 'Glade' in n) else 'run'
    out.append({'n':n,'k':kind,'top':[round(top[0],1),round(top[1],1)],'bot':[round(bot[0],1),round(bot[1],1)],'drop':round(el(*top)-el(*bot)),
                'segs':[[[round(x,1),round(z,1)] for x,z in s] for s in segs]})
# standout top-to-bottom lines (combined named runs)
combos=[('Lookout Bowl to River Run',['Lookout Bowl','Upper River Run','Mid River Run','Lower River Run']),
        ('Liftline top to bottom',['Upper Liftline','Lower Liftline']),
        ('Warm Springs, summit to base',['Warm Springs Face','Lower Warm Springs']),
        ('Christmas Bowl',['Christmas Bowl']),('Easter Bowl',['Easter Bowl']),('Mayday Bowl',['Mayday Bowl']),('Lefty Bowl',['Lefty Bowl']),
        ('Cold Springs Chutes',['Cold Springs Chutes']),('Sunrise Bowl (backcountry)',['Sunrise Bowl (Out of Bounds)']),
        ('Exhibition',['Exhibition']),('Limelight',['Limelight']),('International Trees',['International Trees']),('Fire Trail',['Fire Trail'])]
by={o['n']:o for o in out}
lines=[]
for title,names in combos:
    rs=[by[n] for n in names if n in by]
    if not rs: continue
    t=rs[0]['top']; b=rs[-1]['bot']; lines.append({'t':title,'runs':[r['n'] for r in rs],'top':t,'bot':b,'drop':round(el(*t)-el(*b)),'k':rs[0]['k']})
json.dump({'runs':out,'lines':lines},open('game/lines.json','w'),separators=(',',':'))
print(len(out),'runs',len(lines),'lines'); [print(l['t'],l['drop'],'m') for l in lines]
