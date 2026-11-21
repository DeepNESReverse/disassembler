"""Poses into one sheet for redrawing (STATUS §48): runs/poses/<name>/*.png (1x, magenta the empty) -> a row of the
frames on a transparent background, each scaled SCALE times without smoothing, bottoms aligned, a gap between; with
--labels the frame numbers under them (a second sheet, for us). Also each frame apart, transparent.
  python3 tools/pose-sheet.py runs/poses/bike art/sprites/t800-bike [--scale 6] [--only 1c,1d]
"""
import argparse
import os

from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument('src')
ap.add_argument('out')
ap.add_argument('--scale', type=int, default=6)
ap.add_argument('--only', default='')
ap.add_argument('--cols', type=int, default=0)
# the labelled sheet's background: the level's own (level 2's road is light grey — the bike is black)
ap.add_argument('--bg', default='a8a8a8')
a = ap.parse_args()
BG = tuple(int(a.bg[i:i + 2], 16) for i in (0, 2, 4)) + (255,)

names = sorted(f[:-4] for f in os.listdir(a.src) if f.endswith('.png'))
if a.only:
    names = [n for n in names if n.lstrip('0') in a.only.split(',') or n in a.only.split(',')]
frames = []
for n in names:
    im = Image.open(os.path.join(a.src, n + '.png')).convert('RGBA')
    px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            if px[x, y][:3] == (255, 0, 255):
                px[x, y] = (0, 0, 0, 0)
    frames.append((n, im.resize((im.width * a.scale, im.height * a.scale), Image.NEAREST)))

os.makedirs(a.out, exist_ok=True)
for n, im in frames:
    im.save(os.path.join(a.out, f'{n}.png'))

gap = 4 * a.scale
cols = a.cols or len(frames)
rows = (len(frames) + cols - 1) // cols
cw = max(im.width for _, im in frames)
ch = max(im.height for _, im in frames)
for labels in (False, True):
    lh = 14 * (a.scale // 2) if labels else 0
    sheet = Image.new('RGBA', (cols * (cw + gap) + gap, rows * (ch + gap + lh) + gap), (0, 0, 0, 0) if not labels else BG)
    d = ImageDraw.Draw(sheet)
    for i, (n, im) in enumerate(frames):
        cx, cy = gap + (i % cols) * (cw + gap), gap + (i // cols) * (ch + gap + lh)
        sheet.paste(im, (cx + (cw - im.width) // 2, cy + ch - im.height), im)
        if labels:
            d.text((cx + cw // 2 - 8, cy + ch + 4), '$' + n.upper(), fill=(0, 0, 0, 255))
    sheet.save(a.out + ('-labelled.png' if labels else '.png'))
print(a.out + '.png', len(frames), 'frames')
