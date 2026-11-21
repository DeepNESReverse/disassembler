#!/usr/bin/env python3
"""
The stop-hand's finger (STATUS §40): ChatGPT's 2 x 2 sheet (art/swear-animation.png, 1402 x 1122: four 700 x 560
frames — fist, the middle finger a third up, two thirds, straight — split by grey lines at 700-701 / 560-561, a
white number at each one's bottom left) → four 200 x 160 pictures in exact NES colours (each NES pixel 3.5 real:
sampled at its centre), the numbers blacked out; the first (the fist) as the screen's picture, all four as the
animation's frames on the 256 x 240 screen (the picture at 16, 8) with a timeline: the fist, then the finger up
in three steps, then it stays.

  python3 tools/swear-frames.py art/swear-animation.png --out art/swear-anim
→ art/swear-anim/fist.png (200 x 160), frame-N.png (256 x 240), frames.json, sheet.png
"""
import argparse, json, os
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('sheet')
ap.add_argument('--out', required=True)
ap.add_argument('--at', default='16,8', help='where the picture lies on the screen')
ap.add_argument('--hold', default='45,7,7', help='frames: the fist, each step between (the last stays)')
a = ap.parse_args()

PAL = np.array([[0, 0, 0], [0x54, 0x04, 0x00], [0xDB, 0x28, 0x00], [0xFF, 0x75, 0x61],
                [0x54, 0x54, 0x54], [0x98, 0x96, 0x98], [0xFF, 0xFF, 0xFF]])
img = np.asarray(Image.open(a.sheet).convert('RGB')).astype(int)
# Each frame's top-left and its pixel grid's phase (the 3.5 grid does not land the same in the four: found by the
# fewest pixels apart from the first frame outside the hand).
boxes = [(0, 0, 1.75, 1.75), (702, 0, 0.5, 1.5), (0, 562, 1.5, -0.5), (702, 562, 0.5, -0.5)]
# ChatGPT redrew the whole picture in each frame (hair, jacket a few pixels apart): only the hand's box is taken
# from each, the rest from the first, so nothing but the hand moves.
HAND = (slice(2, 104), slice(14, 72))  # (rows 0-1 of the lower frames are the sheet's grey line)
X, Y = map(int, a.at.split(','))
os.makedirs(a.out, exist_ok=True)
frames, pics = [], []
for n, (fx, fy, ox, oy) in enumerate(boxes):
    cx = np.clip((fx + ox + 3.5 * np.arange(200)).astype(int), 0, img.shape[1] - 1)
    cy = np.clip((fy + oy + 3.5 * np.arange(160)).astype(int), 0, img.shape[0] - 1)
    s = img[cy][:, cx]
    q = np.argmin(((s[:, :, None, :] - PAL[None, None]) ** 2).sum(-1), axis=2)
    pic = PAL[q]
    pic[140:158, 2:18] = 0            # the frame's number (on the black background)
    if pics:
        whole, pic = pic, pics[0].copy()
        pic[HAND] = whole[HAND]
    pics.append(pic)
for n, pic in enumerate(pics):
    screen = np.zeros((240, 256, 3), int)
    screen[Y:Y + 160, X:X + 200] = pic
    p = os.path.join(a.out, f'frame-{n}.png')
    Image.fromarray(screen.astype(np.uint8)).save(p)
    frames.append({'png': p, 'attrs': [[0] * 16 for _ in range(15)]})
Image.fromarray(pics[0].astype(np.uint8)).save(os.path.join(a.out, 'fist.png'))
Image.fromarray(pics[-1].astype(np.uint8)).save(os.path.join(a.out, 'finger.png'))
# What changes between the frames (it should be the hand only).
diff = np.zeros((160, 200), bool)
for p in pics[1:]:
    diff |= (p != pics[0]).any(axis=2)
ys, xs = np.nonzero(diff)
print(f'frames differ in {diff.sum()} pixels, box x {xs.min()}-{xs.max()}, y {ys.min()}-{ys.max()} (picture coordinates)')
h0, step = [int(v) for v in a.hold.split(',')][0], [int(v) for v in a.hold.split(',')][1:]
timeline = [[0, h0]] + [[k, step[min(k - 1, len(step) - 1)]] for k in range(1, len(pics) - 1)] + [[len(pics) - 1, 0]]
json.dump({'frames': frames, 'timeline': timeline, 'cloudPalette': None, 'once': True}, open(os.path.join(a.out, 'frames.json'), 'w'))
sheet = Image.new('RGB', (200 * 4 + 30, 160))
for n, p in enumerate(pics):
    sheet.paste(Image.fromarray(p.astype(np.uint8)), (n * 210, 0))
sheet.resize((sheet.width * 2, 320), Image.NEAREST).save(os.path.join(a.out, 'sheet.png'))
print(f'{len(pics)} frames -> {a.out}')
