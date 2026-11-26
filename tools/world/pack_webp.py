# world/*.webp: lossless WebP copies of the PNG grids the game loads first (valley DEM + forest, Dollar DEM + detail; about 4 MB
# less to download). The PNGs stay the source the tools and node tests read; 12_world_data loads the WebP and falls back to the PNG.
# python3 tools/world/pack_webp.py   (run from the repo root after make_dem / make_sat). Checks every pixel round-trips exactly.
import numpy as np
from PIL import Image
for name, mode in [('world_dem', 'RGB'), ('world_forest', 'RGB'), ('dollar_dem', 'RGBA'), ('dollar_detail', 'RGBA')]:
    src = Image.open(f'world/{name}.png').convert(mode)  # dem: R*256+G decimetres (B, A unused); forest: grey in every channel
    src.save(f'world/{name}.webp', 'WEBP', lossless=True, method=6, exact=True)
    back = np.asarray(Image.open(f'world/{name}.webp').convert(mode))
    assert np.array_equal(back, np.asarray(src)), name + ' did not round-trip'
    print(name, 'ok', len(open(f'world/{name}.png', 'rb').read()), '->', len(open(f'world/{name}.webp', 'rb').read()), 'bytes')
