# Stand-in for the bits of PIL.Image that make_textures.py uses, for Blender builds without Pillow (Kyle's Mac): images are numpy
# arrays and every resize/save goes through ffmpeg (JPEG 4:4:4, lossy or lossless WebP, PNG).
import numpy as np, subprocess, os, tempfile

LANCZOS = 'lanczos'
_FMT = {'L': 'gray', 'RGB': 'rgb24', 'RGBA': 'rgba'}


class _Im:
    def __init__(self, a, mode): self.a, self.mode = a, mode
    @property
    def size(self): return (self.a.shape[1], self.a.shape[0])
    def _ff(self, args, out):
        h, w = self.a.shape[:2]
        cmd = ['ffmpeg', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', _FMT[self.mode], '-s', f'{w}x{h}', '-i', '-'] + args + [out]
        subprocess.run(cmd, input=np.ascontiguousarray(self.a).tobytes(), check=True)
    def resize(self, size, _f=None):
        fd, p = tempfile.mkstemp(suffix='.raw'); os.close(fd)
        try:
            self._ff(['-vf', f'scale={size[0]}:{size[1]}:flags=lanczos', '-f', 'rawvideo', '-pix_fmt', _FMT[self.mode]], p)
            a = np.fromfile(p, np.uint8).reshape(size[1], size[0], -1)
        finally: os.remove(p)
        return _Im(a[..., 0] if self.mode == 'L' else a, self.mode)
    def convert(self, mode):
        a = self.a
        if a.ndim == 2: a = np.dstack([a] * 3)
        if mode == 'RGB': a = a[..., :3]
        elif mode == 'RGBA' and a.shape[2] == 3: a = np.dstack([a, np.full(a.shape[:2], 255, np.uint8)])
        return _Im(a, mode)
    def __array__(self, dtype=None): return self.a if dtype is None else self.a.astype(dtype)
    def save(self, p, quality=90, subsampling=0, optimize=True, method=6, lossless=False, exact=True):
        ext = os.path.splitext(p)[1].lower()
        if ext == '.jpg': args = ['-pix_fmt', 'yuvj444p', '-q:v', str(max(1, round((100 - quality) / 8)))]
        elif ext == '.webp': args = ['-c:v', 'libwebp', '-lossless', '1' if lossless else '0', '-quality', str(quality), '-compression_level', '6']
        else: args = []
        self._ff(args, p)


def fromarray(a, mode=None):
    a = np.asarray(a, np.uint8); return _Im(a, mode or ('L' if a.ndim == 2 else ('RGBA' if a.shape[2] == 4 else 'RGB')))


def open(p):
    out = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', p], capture_output=True, text=True, check=True).stdout.strip().split(',')
    w, h = int(out[0]), int(out[1]); r = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', p, '-f', 'rawvideo', '-pix_fmt', 'rgba', '-'], capture_output=True, check=True).stdout
    return _Im(np.frombuffer(r, np.uint8).reshape(h, w, 4), 'RGBA')
