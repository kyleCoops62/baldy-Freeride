# Town wall textures: 8 CC0 photo-scanned materials from ambientCG (ambientcg.com, CC0 1.0), taken as 1K JPG maps
# (Color, NormalGL, Roughness, AmbientOcclusion) from the zuujis-cc0 GitHub mirror of ambientCG.
# Output (one layer per material, stacked top to bottom, read by 25_towns as a texture array):
#   tex/town_wall_albedo.webp  1024 x 8192  albedo with a little AO baked in; plaster made neutral so the game tints it
#   tex/town_wall_nrm.webp      512 x 4096  R,G = GL normal x,y   B = roughness
# python3 tools/world/make_walltex.py <dir with ambientcg-materials-* clones>
import sys, os, numpy as np
from PIL import Image
SRC = sys.argv[1] if len(sys.argv) > 1 else '.'
# order = layer index in 25_towns WALLMAT
MATS = [('wood-siding', 'WoodSiding008'), ('wood-siding', 'WoodSiding003'), ('wood-siding', 'WoodSiding011'), ('planks', 'Planks001'),
        ('painted-plaster', 'PaintedPlaster017'), ('bricks-2', 'Bricks031'), ('rocks', 'Rocks001'), ('corrugated-steel', 'CorrugatedSteel005')]
A, N = [], []
for repo, m in MATS:
    d = os.path.join(SRC, 'ambientcg-materials-' + repo, m, '1K-JPG', m + '_1K-JPG_')
    col = np.asarray(Image.open(d + 'Color.jpg').convert('RGB').resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255
    if os.path.exists(d + 'AmbientOcclusion.jpg'):
        ao = np.asarray(Image.open(d + 'AmbientOcclusion.jpg').convert('L').resize((1024, 1024), Image.LANCZOS)).astype(np.float32) / 255
        col *= (0.55 + 0.45 * ao)[..., None]
    if m.startswith('PaintedPlaster'):  # neutral off-white, the building's paint colour is applied in the shader
        l = col.mean(axis=2, keepdims=True); col = np.repeat(l / l.mean() * 0.86, 3, axis=2)
    A.append((np.clip(col, 0, 1) * 255 + 0.5).astype(np.uint8))
    nrm = np.asarray(Image.open(d + 'NormalGL.jpg').convert('RGB').resize((512, 512), Image.LANCZOS))
    rp = d + 'Roughness.jpg'
    r = np.asarray(Image.open(rp).convert('L').resize((512, 512), Image.LANCZOS)) if os.path.exists(rp) else np.full((512, 512), 200 if 'Wood' in m else 150, np.uint8)
    N.append(np.dstack([nrm[..., 0], nrm[..., 1], r]).astype(np.uint8))
    print(m, 'albedo mean', (A[-1].reshape(-1, 3).mean(0) / 255).round(3), 'rough mean', round(float(r.mean()) / 255, 2))
Image.fromarray(np.vstack(A)).save('tex/town_wall_albedo.webp', quality=86, method=6)
Image.fromarray(np.vstack(N)).save('tex/town_wall_nrm.webp', quality=90, method=6)
print('sizes', os.path.getsize('tex/town_wall_albedo.webp'), os.path.getsize('tex/town_wall_nrm.webp'))
