#!/usr/bin/env python3
"""
Screen swap (STATUS §40): a photo made ready before the converter.

  --text x0,y0,x1,y1   white text inside that box taken out: its light, grey pixels (and a ring round them) are
                       filled from round about by diffusion — at the NES's size the smear is a few pixels.
  --cutout             the plain white round a cut-out picture (reached from the corners) made black.

  python3 tools/photo-prep.py art/title.png --text 0,850,830,935 --cutout --out art/title-clean.png
"""
import argparse
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('photo')
ap.add_argument('--text', help='x0,y0,x1,y1: the box the text is in')
ap.add_argument('--text-min', type=int, default=170, help='a text pixel: each channel at least this')
ap.add_argument('--text-grey', type=int, default=60, help='… and its channels within this of each other (white, not red)')
ap.add_argument('--grow', type=int, default=3, help='the mask grown by this many pixels (the letters\' soft edges)')
ap.add_argument('--fill', default='diffuse', choices=['diffuse', 'below', 'above'],
                help='how the text is filled: diffusion, or the picture just below / above the box copied in (texture)')
ap.add_argument('--cutout', action='store_true')
ap.add_argument('--out', required=True)
a = ap.parse_args()

img = np.asarray(Image.open(a.photo).convert('RGB')).astype(np.float32)
H, W, _ = img.shape

if a.cutout:
    # Plain white connected to the corners -> black (a flood fill over near-white pixels).
    white = (img.min(axis=2) >= 245)
    seen = np.zeros((H, W), bool)
    stack = [(0, 0), (0, W - 1), (H - 1, 0), (H - 1, W - 1)]
    while stack:
        y, x = stack.pop()
        if y < 0 or x < 0 or y >= H or x >= W or seen[y, x] or not white[y, x]:
            continue
        seen[y, x] = True
        stack += [(y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)]
    img[seen] = 0
    print(f'cutout: {seen.sum()} white pixels round the picture made black')

if a.text:
    x0, y0, x1, y1 = map(int, a.text.split(','))
    box = img[y0:y1, x0:x1]
    mask = np.zeros((H, W), bool)
    m = (box.min(axis=2) >= a.text_min) & (box.max(axis=2) - box.min(axis=2) <= a.text_grey)
    mask[y0:y1, x0:x1] = m
    for _ in range(a.grow):  # grow by one pixel each time (4-neighbours)
        g = mask.copy()
        g[1:, :] |= mask[:-1, :]; g[:-1, :] |= mask[1:, :]; g[:, 1:] |= mask[:, :-1]; g[:, :-1] |= mask[:, 1:]
        mask = g & np.pad(np.ones((y1 - y0, x1 - x0), bool), ((y0, H - y1), (x0, W - x1)))
    print(f'text: {mask.sum()} pixels to fill in the box {x0},{y0}-{x1},{y1}')
    if a.fill in ('below', 'above'):
        # The whole box (not the letters' shapes) replaced by the same columns from just outside it — a beard below a
        # caption is still beard — faded in over `feather` rows at the box's top and bottom.
        d = (y1 - y0) * (1 if a.fill == 'below' else -1)
        src = np.roll(img, -d, axis=0)
        out = img.copy()
        feather = max(4, (y1 - y0) // 4)
        for y in range(y0, y1):
            w = min(1.0, (y - y0 + 1) / feather, (y1 - y) / feather)
            out[y, x0:x1] = img[y, x0:x1] * (1 - w) + src[y, x0:x1] * w
        # The letters themselves fully replaced, even in the fade rows; what was black round a cut-out stays black.
        out[mask] = src[mask]
        out[img.max(axis=2) < 12] = 0
        img = out
        mask[:] = False
    # Diffusion: every masked pixel the mean of its known neighbours, over and over, the known ones growing inward.
    known = ~mask
    out = img.copy()
    if not mask.any():
        known[:] = True
    out[mask] = 0
    for it in range(2000):
        if known.all():
            break
        s = np.zeros_like(out); n = np.zeros((H, W), np.float32)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            sh = np.roll(out * known[..., None], (dy, dx), axis=(0, 1)); kn = np.roll(known, (dy, dx), axis=(0, 1))
            s += sh; n += kn
        fill = (~known) & (n > 0)
        out[fill] = s[fill] / n[fill][:, None]
        known = known | fill
    # A few rounds of smoothing over the filled pixels only, to soften the fronts.
    for _ in range(30):
        s = np.zeros_like(out)
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            s += np.roll(out, (dy, dx), axis=(0, 1))
        out[mask] = (s[mask] / 4)
    img = out

Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)).save(a.out)
print(a.out)
