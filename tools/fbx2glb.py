import sys,json,struct,io,math
import numpy as np
from PIL import Image
from fbxparse import parse
SRC=sys.argv[1]; OUT=sys.argv[2]; KEEP=sys.argv[3].split(',') if len(sys.argv)>3 else ['Body','Eyes','Eyelashes','Hair']
TEX=int(sys.argv[4]) if len(sys.argv)>4 else 2048
ver,top=parse(SRC); T={t['n']:t for t in top}; O=T['Objects']['c']; C=T['Connections']['c']
nm=lambda o:o['p'][0].split('\x00')[0]
def kid(o,n):
    for c in o['c']:
        if c['n']==n:return c
def props(o):
    P={}
    for c in o['c']:
        if c['n']=='Properties60':
            for q in c['c']:P[q['p'][0]]=q['p'][3:]
    return P
def euler(d):
    x,y,z=[math.radians(v) for v in d]
    Rx=np.array([[1,0,0],[0,math.cos(x),-math.sin(x)],[0,math.sin(x),math.cos(x)]])
    Ry=np.array([[math.cos(y),0,math.sin(y)],[0,1,0],[-math.sin(y),0,math.cos(y)]])
    Rz=np.array([[math.cos(z),-math.sin(z),0],[math.sin(z),math.cos(z),0],[0,0,1]])
    return Rz@Ry@Rx
def m2q(R):
    t=np.trace(R)
    if t>0:s=math.sqrt(t+1)*2;w=0.25*s;x=(R[2,1]-R[1,2])/s;y=(R[0,2]-R[2,0])/s;z=(R[1,0]-R[0,1])/s
    elif R[0,0]>R[1,1] and R[0,0]>R[2,2]:s=math.sqrt(1+R[0,0]-R[1,1]-R[2,2])*2;w=(R[2,1]-R[1,2])/s;x=0.25*s;y=(R[0,1]+R[1,0])/s;z=(R[0,2]+R[2,0])/s
    elif R[1,1]>R[2,2]:s=math.sqrt(1+R[1,1]-R[0,0]-R[2,2])*2;w=(R[0,2]-R[2,0])/s;x=(R[0,1]+R[1,0])/s;y=0.25*s;z=(R[1,2]+R[2,1])/s
    else:s=math.sqrt(1+R[2,2]-R[0,0]-R[1,1])*2;w=(R[1,0]-R[0,1])/s;x=(R[0,2]+R[2,0])/s;y=(R[1,2]+R[2,1])/s;z=0.25*s
    q=np.array([x,y,z,w]);return (q/np.linalg.norm(q)).tolist()
models={nm(o):o for o in O if o['n']=='Model'}
parent={}
for c in C:
    a,b=c['p'][1].split('\x00')[0],c['p'][2].split('\x00')[0]
    if c['p'][0]=='OO' and a in models and b in models: parent[a]=b
bones=[n for n,o in models.items() if o['p'][1]=='LimbNode']
# local matrices from Lcl props
L={}
for b in bones:
    P=props(models[b]); M=np.eye(4); M[:3,:3]=euler(P.get('PreRotation',[0,0,0]))@euler(P['Lcl Rotation']); M[:3,3]=P['Lcl Translation']; L[b]=M
G={}
def glob(b):
    if b in G:return G[b]
    p=parent.get(b); G[b]=(glob(p) if p in L else np.eye(4))@L[b]; return G[b]
for b in bones:glob(b)
# clusters
clusters={}
for o in O:
    if o['n']=='Deformer' and o['p'][1]=='Cluster':clusters[nm(o)]=o
cl_bone={};cl_skin={};skin_mesh={}
for c in C:
    a,b=c['p'][1].split('\x00')[0],c['p'][2].split('\x00')[0]
    if b in clusters and a in L: cl_bone[b]=a
    if a in clusters and b.startswith('Skin'): cl_skin[a]=b
    if a.startswith('Skin ') and b in models: skin_mesh[a]=b
# check bind: TransformLink vs Lcl-derived global
link={}
for cn,o in clusters.items():
    M=np.array(kid(o,'TransformLink')['p']).reshape(4,4).T; link[cl_bone[cn]]=M
err=max(np.abs(link[b]-G[b]).max() for b in link); print('bind mismatch max',err)
# height normalisation
body=models['Body']; v=np.array(kid(body,'Vertices')['p']).reshape(-1,3); S=1.80/(v[:,1].max()-v[:,1].min()); print('scale',S)
order=[]; 
def visit(b):
    order.append(b)
    for c in bones:
        if parent.get(c)==b: visit(c)
for b in bones:
    if parent.get(b) not in L: visit(b)
bidx={b:i for i,b in enumerate(order)}
# use bind globals: link if present else Lcl-derived (rebased onto parent's link)
BG={}
for b in order:
    if b in link: BG[b]=link[b]
    else:
        p=parent.get(b); BG[b]=(BG[p] if p in BG else np.eye(4))@L[b]
nodes=[];
for b in order:
    p=parent.get(b); loc=np.linalg.inv(BG[p])@BG[b] if p in BG else BG[b]
    Rm=loc[:3,:3]; sc=np.linalg.norm(Rm,axis=0); Rm=Rm/sc
    nodes.append({'name':b.replace('mixamorig:',''),'translation':(loc[:3,3]*S).tolist(),'rotation':m2q(Rm)})
for b in order:
    ch=[bidx[c] for c in order if parent.get(c)==b]
    if ch: nodes[bidx[b]]['children']=ch
bin_=bytearray(); views=[]; accs=[]
def add(arr,comp,typ,target=None,minmax=False):
    global bin_
    while len(bin_)%4:bin_.append(0)
    b=arr.tobytes(); off=len(bin_); bin_+=b
    v={'buffer':0,'byteOffset':off,'byteLength':len(b)}
    if target:v['target']=target
    views.append(v); n={'f':5126,'H':5123,'I':5125}[comp]
    a={'bufferView':len(views)-1,'componentType':n,'count':arr.shape[0],'type':typ}
    if minmax:a['min']=arr.min(0).tolist();a['max']=arr.max(0).tolist()
    accs.append(a); return len(accs)-1
images=[];textures=[];materials=[];meshes=[];gnodes=[]
vids={};byfile={}
for o in O:
    if o['n']!='Video':continue
    c=kid(o,'Content'); fn=kid(o,'Filename')['p'][0].split('/')[-1]
    if c and c['p'] and len(c['p'][0])>0: byfile[fn]=c['p'][0]
for o in O:
    if o['n']=='Video':
        fn=kid(o,'Filename')['p'][0].split('/')[-1]; vids[nm(o).replace('_ncl1_1','')]=byfile.get(fn)
        if vids[nm(o).replace('_ncl1_1','')] is None: print('missing',fn)
texmap={}
for c in C:
    if c['p'][0]=='OP':texmap.setdefault(c['p'][2].split('\x00')[0],{})[c['p'][3]]=c['p'][1].split('\x00')[0]
def addimg(im,fmt,q=90):
    bio=io.BytesIO(); im.save(bio,fmt,quality=q) if fmt=='JPEG' else im.save(bio,fmt,optimize=True)
    global bin_
    while len(bin_)%4:bin_.append(0)
    off=len(bin_);bin_+=bio.getvalue();views.append({'buffer':0,'byteOffset':off,'byteLength':len(bio.getvalue())})
    images.append({'bufferView':len(views)-1,'mimeType':'image/jpeg' if fmt=='JPEG' else 'image/png'});textures.append({'source':len(images)-1});return len(textures)-1
def load(n,size):
    im=Image.open(io.BytesIO(vids[n])); 
    if max(im.size)>size: im=im.resize((size,size),Image.LANCZOS)
    return im
matcache={}
def material(mn):
    if mn in matcache:return matcache[mn]
    tm=texmap.get(mn,{}); m={'name':mn,'pbrMetallicRoughness':{'metallicFactor':0.0,'roughnessFactor':1.0}}
    size=TEX if mn=='Bodymat' else TEX//2
    alpha=tm.get('TransparentColor')
    if 'DiffuseColor' in tm:
        d=load(tm['DiffuseColor'],size).convert('RGB')
        if alpha:
            a=load(alpha,size).convert('L').resize(d.size); d=d.copy(); d.putalpha(a); m['pbrMetallicRoughness']['baseColorTexture']={'index':addimg(d,'PNG')}; m['alphaMode']='MASK'; m['alphaCutoff']=0.4; m['doubleSided']=True
        else: m['pbrMetallicRoughness']['baseColorTexture']={'index':addimg(d,'JPEG',88)}
    if 'NormalMap' in tm: m['normalTexture']={'index':addimg(load(tm['NormalMap'],size).convert('RGB'),'JPEG',92)}
    if 'ShininessExponent' in tm:
        gl=np.array(load(tm['ShininessExponent'],size).convert('L'),dtype=np.float32)/255
        rough=np.clip(1-gl*0.85,0.15,1); orm=np.zeros(gl.shape+(3,),np.uint8); orm[...,0]=255; orm[...,1]=(rough*255).astype(np.uint8)
        m['pbrMetallicRoughness']['metallicRoughnessTexture']={'index':addimg(Image.fromarray(orm),'JPEG',90)}
    materials.append(m); matcache[mn]=len(materials)-1; return matcache[mn]
def plainmat():
    if 'plain' in matcache:return matcache['plain']
    materials.append({'name':'garment_base','pbrMetallicRoughness':{'baseColorFactor':[0.5,0.5,0.5,1],'metallicFactor':0,'roughnessFactor':1}}); matcache['plain']=len(materials)-1; return matcache['plain']
mat_of={}
for c in C:
    a,b=c['p'][1].split('\x00')[0],c['p'][2].split('\x00')[0]
    if c['p'][0]=='OO' and a.endswith('mat') and b in models: mat_of[b]=a
skinjoints=list(range(len(order)))
ibm=np.stack([np.linalg.inv(BG[b]).T for b in order]).astype(np.float32)
for b in order: pass
ibm2=[]
for b in order:
    M=BG[b].copy(); M[:3,3]*=S; ibm2.append(np.linalg.inv(M).T.reshape(-1))
ibm_acc=add(np.array(ibm2,np.float32),'f','MAT4')
skins=[{'joints':skinjoints,'inverseBindMatrices':ibm_acc,'skeleton':0}]
for mname in KEEP:
    o=models[mname]; V=np.array(kid(o,'Vertices')['p']).reshape(-1,3)*S
    pvi=np.array(kid(o,'PolygonVertexIndex')['p'],dtype=np.int64)
    le=kid(o,'LayerElementNormal'); Nn=np.array(kid(le,'Normals')['p']).reshape(-1,3); nmap=kid(le,'MappingInformationType')['p'][0]
    lu=kid(o,'LayerElementUV'); UV=np.array(kid(lu,'UV')['p']).reshape(-1,2); UI=np.array(kid(lu,'UVIndex')['p'],dtype=np.int64)
    # skin weights per control point
    nv=len(V); W=np.zeros((nv,4));J=np.zeros((nv,4),np.int64)
    wl=[[] for _ in range(nv)]
    sk='Skin '+mname
    for cn,o2 in clusters.items():
        if cl_skin.get(cn)!=sk:continue
        ix=kid(o2,'Indexes');ws=kid(o2,'Weights')
        if not ix:continue
        for i,w in zip(ix['p'],ws['p']):wl[i].append((w,bidx[cl_bone[cn]]))
    for i,l in enumerate(wl):
        l.sort(reverse=True);l=l[:4];s=sum(w for w,_ in l) or 1
        for k,(w,j) in enumerate(l):W[i,k]=w/s;J[i,k]=j
    # split per polygon-vertex (position, uv)
    cp=np.where(pvi<0,-pvi-1,pvi); key={};pos=[];nor=[];uvs=[];jj=[];ww=[];idx=[];poly=[]
    for k in range(len(pvi)):
        vi=cp[k];ui=UI[k];kk=(vi,ui)
        if kk not in key:
            key[kk]=len(pos);pos.append(V[vi]);nor.append(Nn[vi] if nmap=='ByVertice' else Nn[k]);u=UV[ui];uvs.append((u[0],1-u[1]));jj.append(J[vi]);ww.append(W[vi])
        poly.append(key[kk])
        if pvi[k]<0:
            for t in range(1,len(poly)-1):idx+= [poly[0],poly[t],poly[t+1]]
            poly=[]
    pos=np.array(pos,np.float32);nor=np.array(nor,np.float32);nor/=np.linalg.norm(nor,axis=1,keepdims=True)+1e-9
    prim={'attributes':{'POSITION':add(pos,'f','VEC3',34962,True),'NORMAL':add(nor,'f','VEC3',34962),'TEXCOORD_0':add(np.array(uvs,np.float32),'f','VEC2',34962),
        'JOINTS_0':add(np.array(jj,np.uint16),'H','VEC4',34962),'WEIGHTS_0':add(np.array(ww,np.float32),'f','VEC4',34962)},
        'indices':add(np.array(idx,np.uint32),'I','SCALAR',34963),'material':plainmat() if mname in ('Tops','Bottoms','Shoes') else material(mat_of[mname])}
    meshes.append({'name':mname,'primitives':[prim]}); gnodes.append({'name':mname,'mesh':len(meshes)-1,'skin':0})
    print(mname,len(pos),'verts',len(idx)//3,'tris')
allnodes=nodes+gnodes
root={'name':'Rider','children':[0]+list(range(len(nodes),len(allnodes)))}
allnodes.append(root)
gl={'asset':{'version':'2.0','generator':'baldy fbx6 converter'},'scene':0,'scenes':[{'nodes':[len(allnodes)-1]}],'nodes':allnodes,'meshes':meshes,'skins':skins,
    'accessors':accs,'bufferViews':views,'buffers':[{'byteLength':len(bin_)}],'materials':materials,'textures':textures,'images':images,'samplers':[{'magFilter':9729,'minFilter':9987}]}
for t in textures:t['sampler']=0
js=json.dumps(gl,separators=(',',':')).encode()
while len(js)%4:js+=b' '
while len(bin_)%4:bin_.append(0)
out=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(bin_))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(bin_),0x004E4942)+bytes(bin_)
open(OUT,'wb').write(out);print('wrote',OUT,len(out)//1024,'KB')
