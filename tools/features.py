# Build terrain feature layers for Baldy from USGS lidar (4 m) + Sentinel-2 winter imagery (2023-02-12, clear sky)
import numpy as np, json, re
from PIL import Image
from scipy import ndimage as nd
L=np.load('dem/lidar4m.npy').astype(np.float64); RH,RW=L.shape; DX=7650.63/(RW-1); DZ=7795.76/(RH-1)
s2=np.load('s2/s2_20230212.npz'); g,sw=s2['B03'],s2['B11']; scl=s2['SCL'].astype(int)
ndsi=(g-sw)/(g+sw+1e-6)
base=np.array(Image.open('game/baldy.png').convert('RGB')).astype(np.float64)
cov=np.array(Image.fromarray((base[:,:,2]).astype(np.uint8)).resize((RW,RH),Image.BILINEAR)).astype(np.float64)/255
det=np.array(Image.open('game/detail.png').convert('RGB'))
groom=det[:,:,2].astype(np.float64)/255; rock_old=det[:,:,1].astype(np.float64)/255
gz,gx=np.gradient(L,DZ,DX); slope=np.degrees(np.arctan(np.hypot(gx,gz)))
# downhill direction: -grad. "faces" vector (fx,fz) points downhill. North is -z.
fx,fz=-gx,-gz; fl=np.hypot(fx,fz)+1e-9; fx/=fl; fz/=fl
faceN=-fz; faceE=fx   # +1 when the slope faces north / east
elev=L
def lap(a,s): b=nd.gaussian_filter(a,s); return nd.laplace(b)/(DX*DX)
lap3=lap(L,3); lap1=lap(L,1.2)
offp=np.clip((0.35-groom)/0.25,0,1)
# ---------- rock / cliffs: snow-free in mid-winter imagery, steep in lidar, not forest ----------
sat_bare=np.clip((0.55-ndsi)/0.3,0,1)*(scl!=11)
treeish=np.clip((cov-0.15)/0.3,0,1)
rock=np.maximum(rock_old, sat_bare*(1-treeish)*np.clip((slope-30)/10,0,1))
rock=np.maximum(rock, np.clip((slope-47)/6,0,1))
rock=nd.gaussian_filter(rock,0.7)
cliff=(rock>0.5)&(slope>40)
feat=np.zeros_like(L)
# crisper, fractured cliff faces: unsharp-mask the lidar inside rock bands
um=(L-nd.gaussian_filter(L,2.5)); feat+=np.clip(um*0.9,-2.5,2.5)*np.clip((rock-0.3)/0.4,0,1)
fr=nd.gaussian_filter(np.random.default_rng(3).standard_normal(L.shape),0.8)
feat+=fr*0.35*np.clip((rock-0.4)/0.4,0,1)
# clean landings: smooth snow aprons just below cliff bands
dist_cliff=nd.distance_transform_edt(~cliff)*DX
below=(dist_cliff>2)&(dist_cliff<30)&(~cliff)&(slope<44)
apron_target=nd.gaussian_filter(L,4)-L
feat+=np.where(below,np.clip(apron_target,-0.6,1.0)*np.clip(1-(dist_cliff-2)/28,0,1)*0.8,0)
# ---------- ridges, cornices and wind lips (prevailing wind from the SW/W, so lee faces are NE/E) ----------
ridge=(lap3<-0.012)&(slope<30)&(elev>2350)
ridge=nd.binary_opening(ridge,iterations=1)
lee=np.clip(0.6*faceN+0.8*faceE,0,1.2)            # NE/E facing
wind=np.clip(-(0.6*faceN+0.8*faceE),0,1.2)         # SW/W facing (windward)
dr=nd.distance_transform_edt(~ridge)*DX
corn=(dr<7)&(lee>0.35)&(slope>22)&(rock<0.5)
hc=np.clip((elev-2350)/350,0.4,1.0)*2.2*np.clip(lee,0,1)
prof=np.where(dr<4.5,1.0,np.clip(1-(dr-4.5)/1.6,0,1))   # flat shelf, then an abrupt drop
feat+=np.where(corn,hc*prof,0)
# wind lips on smaller convex breaks
lipm=(lap1<-0.03)&(lee>0.3)&(slope>18)&(slope<40)&(~corn)&(offp>0.5)&(rock<0.4)
lipm=nd.binary_dilation(lipm,iterations=1)
lipd=nd.distance_transform_edt(~lipm)*DX
feat+=np.where(lipd<3,0.7*np.clip(1-lipd/3,0,1)**0.5*np.clip(lee,0,1),0)*offp
# ---------- spines and flutes on steep, open lee faces ----------
yy,xx=np.mgrid[0:RH,0:RW]; X=xx*DX; Z=yy*DZ
across=X*(-fz)+Z*fx
fl_w=7.5
spine=(1-np.abs(np.sin(np.pi*across/fl_w)))**3-0.25
spz=np.clip((slope-36)/5,0,1)*np.clip((55-slope)/6,0,1)*np.clip(1-cov*2,0,1)*(1-np.clip(rock*1.2,0,1))*offp
spz=nd.gaussian_filter(spz,2)
feat+=spine*1.1*spz
# ---------- pillows: rock-studded glades on 26-42 deg ----------
rng=np.random.default_rng(11)
pz=(cov>0.15)&(cov<0.7)&(slope>26)&(slope<42)&(offp>0.5)
zone=nd.gaussian_filter(rng.random(L.shape),25); zone=(zone-zone.mean())/zone.std()
pz&=zone>0.6
pil=np.zeros_like(L); cand=np.argwhere(pz)
rng.shuffle(cand)
for (j,i) in cand[:9000]:
    r=rng.uniform(1.6,2.8); h=rng.uniform(0.8,1.7); rr=int(r*2.2/DX)+1
    j0,j1,i0,i1=max(0,j-rr),min(RH,j+rr+1),max(0,i-rr),min(RW,i+rr+1)
    dy,dx=np.mgrid[j0-j:j1-j,i0-i:i1-i]; d=np.hypot(dx*DX,dy*DZ)/r
    bump=h*np.clip(1-d*d,0,1)**0.6
    pil[j0:j1,i0:i1]=np.maximum(pil[j0:j1,i0:i1],bump)
feat+=pil
feat*= (1-np.clip((groom-0.3)/0.3,0,1))   # never on groomed runs
# ---------- snow type: 0 normal, 1 wind-scoured/firm, 2 sastrugi, 3 wind-loaded ----------
st=np.zeros(L.shape,np.uint8)
st[(wind>0.45)&(elev>2300)&(lap3<-0.004)]=1
st[(wind>0.3)&(elev>2600)&(slope<28)&(lap3<-0.008)]=2
st[(lee>0.5)&(lap3>-0.002)&(elev>2250)&(dr<90)]=3
st[groom>0.6]=0
# ---------- write ----------
fe=np.clip(np.round(feat/0.05)+128,0,255).astype(np.uint8)
out=np.stack([(np.clip(rock,0,1)*255).astype(np.uint8),fe,(st*80).astype(np.uint8)],-1)
Image.fromarray(out).save('game/features.png',optimize=True)
print('feature range',feat.min(),feat.max(),'cornice cells',corn.sum(),'lip',(lipd<3).sum(),'pillows',(pil>0.3).sum(),'spine',(spz>0.3).sum(),'cliff',cliff.sum())
# satellite true colour for distant terrain shading
rgb=np.stack([s2['B04'],s2['B03'],s2['B02']],-1); rgb=np.clip(rgb/11000,0,1)**(1/1.5)
Image.fromarray((rgb*255).astype(np.uint8)).save('game/sat.jpg',quality=86)
