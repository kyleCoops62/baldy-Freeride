import math, urllib.request, io, sys
from PIL import Image
import numpy as np
z=14
def tile(lat,lon):
    n=2**z; x=(lon+180)/360*n
    y=(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
    return x,y
lat0,lat1,lon0,lon1=43.635,43.705,-114.45,-114.355
x0,y0=tile(lat1,lon0); x1,y1=tile(lat0,lon1)
tx0,ty0,tx1,ty1=int(x0),int(y0),int(x1),int(y1)
print(tx0,ty0,tx1,ty1)
W=(tx1-tx0+1)*256;H=(ty1-ty0+1)*256
big=np.zeros((H,W),np.float32)
for tx in range(tx0,tx1+1):
  for ty in range(ty0,ty1+1):
    d=urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{tx}/{ty}.png",timeout=30).read()
    a=np.asarray(Image.open(io.BytesIO(d)).convert('RGB')).astype(np.float32)
    h=a[...,0]*256+a[...,1]+a[...,2]/256-32768
    big[(ty-ty0)*256:(ty-ty0+1)*256,(tx-tx0)*256:(tx-tx0+1)*256]=h
# crop to bbox
px0=int((x0-tx0)*256);px1=int((x1-tx0)*256);py0=int((y0-ty0)*256);py1=int((y1-ty0)*256)
c=big[py0:py1,px0:px1]
np.save('crop.npy',c)
print(c.shape,c.min(),c.max())
i=np.unravel_index(c.argmax(),c.shape)
lat=lat1-(i[0]/c.shape[0])*(lat1-lat0);lon=lon0+(i[1]/c.shape[1])*(lon1-lon0)
print('max at',lat,lon,c.max()*3.28084,'ft')
mpp=40075016*math.cos(math.radians(43.67))/2**z/256
print('m/px',mpp, 'size m',c.shape[1]*mpp,c.shape[0]*mpp)
