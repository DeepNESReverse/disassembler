#!/usr/bin/env python3
"""
The title's smoke (STATUS §40): the boss exhales and a white cloud fills the frame (the film's "carcinogen vapor"
shot). From the title picture (NES colours, 256 x 240) → frames in exact NES colours, each 16 x 16 block in one
palette: the picture's reds (palette 0) or the cloud's whites (palette 1: black, light red, pale pink, white),
and a timeline. A density field per frame — a blob out of the mouth, bursting into the screen with a ragged
edge, then flying off to the left, thinning away; blocks thick with it go white (the face showing through in light tones, dithered),
red blocks at its edge lighten. The logo's blocks and everything outside the picture's area are left alone.

  python3 tools/smoke-frames.py art/title-head.png --area 16,56,208,216 --mouth 108,157 --out art/smoke
→ art/smoke/frame-NN.png, art/smoke/frames.json ({frames: [{png, attrs: 15 x 16 palettes}], timeline: [[frame, hold]]})
"""
import argparse, json, math, os
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('picture')
ap.add_argument('--area', default='16,56,208,216', help='x0,y0,x1,y1: the picture (blocks outside are not touched)')
ap.add_argument('--mouth', default='108,157')
ap.add_argument('--logo', default='144,24,256,88', help='x0,y0,x1,y1: kept as it is (the logo)')
ap.add_argument('--grow', type=int, default=8, help='frames of the cloud growing')
ap.add_argument('--fade', type=int, default=8, help='frames of it flying off to the left')
ap.add_argument('--seed', type=int, default=7)
ap.add_argument('--out', required=True)
a = ap.parse_args()

NES = {0x0F: (0, 0, 0), 0x06: (0x54, 0x04, 0x00), 0x16: (0xDB, 0x28, 0x00), 0x26: (0xFF, 0x75, 0x61),
       0x36: (0xEC, 0xB8, 0xB0), 0x30: (0xFF, 0xFF, 0xFF)}
RED = [0x0F, 0x06, 0x16, 0x26]          # palette 0 (the picture)
CLOUD = [0x0F, 0x26, 0x36, 0x30]        # palette 1 (the cloud) — written into the title's palette entry
LUMA = lambda c: 0.30 * c[0] + 0.59 * c[1] + 0.11 * c[2]

pic = np.asarray(Image.open(a.picture).convert('RGB')).astype(int)
H, W = 240, 256
x0, y0, x1, y1 = map(int, a.area.split(','))
lx0, ly0, lx1, ly1 = map(int, a.logo.split(','))
mx, my = map(int, a.mouth.split(','))
# The picture's own colour index per pixel (0-3 of the reds), its brightness 0..1.
idx = np.zeros((H, W), int)
for k, c in enumerate(RED):
    idx[(pic == np.array(NES[c])).all(axis=2)] = k
bright = idx / 3.0

rng = np.random.default_rng(a.seed)
# Value noise (a few octaves) for the cloud's ragged edge and its billows.
def noise(scale, oct=4):
    out = np.zeros((H, W))
    amp, tot = 1.0, 0.0
    for o in range(oct):
        s = max(2, int(scale / (2 ** o)))
        g = rng.random((H // s + 3, W // s + 3))
        im = Image.fromarray((g * 255).astype(np.uint8)).resize(((W // s + 3) * s, (H // s + 3) * s), Image.BICUBIC)
        out += amp * (np.asarray(im)[:H, :W] / 255.0)
        tot += amp; amp *= 0.5
    return out / tot
N1, N2 = noise(48), noise(24)
yy, xx = np.mgrid[0:H, 0:W]
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16.0
dither = BAYER[yy % 4, xx % 4]

def field(r, cx, cy, thin=0.0):
    """Density 0..1: a blob of radius r round (cx, cy), ragged by noise, thinned by `thin`."""
    dx, dy = (xx - cx) / 1.15, (yy - cy) * 1.05
    d = np.sqrt(dx * dx + dy * dy) / max(r, 1)
    edge = 1.0 - d + (N1 - 0.5) * 0.9
    dens = np.clip(edge * 2.2, 0, 1) * (0.75 + 0.5 * N2)
    return np.clip(dens - thin * (0.6 + 0.8 * N2), 0, 1)

def in_area(x, y):
    return x0 <= x < x1 and y0 <= y < y1 and not (lx0 <= x < lx1 and ly0 <= y < ly1)

def frame(dens):
    out = pic.copy()
    attrs = [[0] * 16 for _ in range(15)]
    for by in range(15):
        for bx in range(16):
            X, Y = bx * 16, by * 16
            if not all(in_area(X + i, Y + j) for i in (0, 15) for j in (0, 15)):
                continue
            blk = dens[Y:Y + 16, X:X + 16]
            if blk.mean() > 0.45:
                # White: the face in light tones under the cloud, the cloud's billows over it, dithered.
                attrs[by][bx] = 1
                v = 0.55 * bright[Y:Y + 16, X:X + 16] + 0.6 * blk
                q = np.clip(np.floor(v * 3 + dither[Y:Y + 16, X:X + 16] * 0.999), 0, 3).astype(int)
                for j in range(16):
                    for i in range(16):
                        out[Y + j, X + i] = NES[CLOUD[q[j, i]]]
            elif blk.max() > 0.05:
                # Red at the cloud's edge: the picture lightened towards palette 0's lightest, dithered.
                k = idx[Y:Y + 16, X:X + 16].astype(float)
                up = blk * 2.2
                q = np.clip(np.floor(k + up * dither[Y:Y + 16, X:X + 16] + 0.5 * up), 0, 3).astype(int)
                for j in range(16):
                    for i in range(16):
                        out[Y + j, X + i] = NES[RED[q[j, i]]]
    return out, attrs

os.makedirs(a.out, exist_ok=True)
frames, timeline = [], []
def add(dens, hold):
    img, attrs = frame(dens)
    n = len(frames)
    p = os.path.join(a.out, f'frame-{n:02d}.png')
    Image.fromarray(img.astype(np.uint8)).save(p)
    frames.append({'png': p, 'attrs': attrs})
    timeline.append([n, hold])

zero = np.zeros((H, W))
add(zero, 150)                                   # 0: the picture, still (2.5 s)
for k in range(1, a.grow + 1):                   # the exhale: out of the mouth into the screen, fast then slower
    t = k / a.grow
    r = 8 + 78 * (1 - (1 - t) ** 2)
    add(field(r, mx, my - 14 * t), 5 if k < a.grow else 60)
full = (a.grow, )
for k in range(1, a.fade + 1):                   # flying off to the left, thinning as it goes
    t = k / a.fade
    add(field(86 + 8 * t, mx - 95 * t, my - 14 - 8 * t, thin=t * t * 1.1), 7)
json.dump({'frames': frames, 'timeline': timeline, 'cloudPalette': CLOUD}, open(os.path.join(a.out, 'frames.json'), 'w'))
# A contact sheet to look at.
sheet = Image.new('RGB', (W * 5, H * ((len(frames) + 4) // 5)))
for n, f in enumerate(frames):
    sheet.paste(Image.open(f['png']), ((n % 5) * W, (n // 5) * H))
sheet.save(os.path.join(a.out, 'sheet.png'))
print(f'{len(frames)} frames -> {a.out}')
