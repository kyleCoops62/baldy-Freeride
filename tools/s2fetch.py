import rasterio, numpy as np
from rasterio.warp import transform_bounds, reproject, Resampling
from rasterio.transform import from_bounds
B='/vsicurl/https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/11/T/QJ/2023/2/S2A_11TQJ_20230212_0_L2A/'
lat0,lat1,lon0,lon1=43.635,43.705,-114.45,-114.355
RW,RH=1912,1949  # match detail.png grid (4 m)
dst_t=from_bounds(lon0,lat0,lon1,lat1,RW,RH)
out={}
for b in ['B03','B11','B04','B02','B08','SCL']:
    with rasterio.open(B+b+'.tif') as src:
        arr=np.zeros((RH,RW),np.float32)
        reproject(rasterio.band(src,1),arr,src_transform=src.transform,src_crs=src.crs,dst_transform=dst_t,dst_crs='EPSG:4326',resampling=Resampling.bilinear if b!='SCL' else Resampling.nearest)
        out[b]=arr; print(b,arr.min(),arr.max(),arr.mean())
np.savez_compressed('s2/s2_20230212.npz',**out)
