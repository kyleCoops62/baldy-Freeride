import sys,glob
from PIL import Image,ImageDraw
pre=sys.argv[1]; fs=sorted(glob.glob(f'strip/{pre}_*.png')); cols=6; w,h=320,180
rows=(len(fs)+cols-1)//cols; S=Image.new('RGB',(w*cols,h*rows))
for i,f in enumerate(fs):
  im=Image.open(f).convert('RGB').resize((w,h)); d=ImageDraw.Draw(im); d.text((6,4),f'{i*0.125:.3f}s',fill=(255,255,0)); S.paste(im,((i%cols)*w,(i//cols)*h))
S.save(f'strip/{pre}_sheet.jpg',quality=85)
