"""The game's art for xrom.dev (~/xrom/public/art/total-recall), from the cartridge's own pictures only:
the title screen and the run's frames on the headless NES (src/shots.ts, src/run.ts), the maps.

    node --experimental-strip-types --no-warnings src/shots.ts runs/art "wait 360, shot title"
    node --experimental-strip-types --no-warnings src/previews.ts ~/xrom/public/art/total-recall runs/art
    python3 src/art.py runs/art <out dir>

- logo.png: the title screen's "TOTAL RECALL" (lines 44-82, the letters' bottom bar the last), its two pinks only, each piece of them
  bigger than a star (the stars are single pixels of the same pinks), on nothing; x1, the page scales.
- hero.png: Quaid standing on the street, the sprite layer alone of run frame 700 (sprites.png).
- cover.png: the street's map (area 1), x 200-455: the cinema, 256 x 208.
- og.png (1200 x 630): the street's map x3 darkened, the logo x4 and Quaid x4 over it.
- art.json: the sizes, as the other games'.
"""
import json
import os
import sys

from PIL import Image

src, out = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
levels = os.path.join(here, 'out/levels')
os.makedirs(out, exist_ok=True)

# The logo: the pinks of the title's letters, in pieces (8-connected) of more than 3 pixels.
title = Image.open(os.path.join(src, 'title.png')).convert('RGB')
X0, Y0, X1, Y1 = 56, 44, 184, 83
PINKS = {(236, 184, 176), (255, 117, 97)}
w, h = X1 - X0, Y1 - Y0
# The triangle's apex comes up between the L and the R (x 116-121 from line 76): not the letters.
apex = lambda x, y: 116 <= x <= 121 and y >= 76
on = [[title.getpixel((X0 + x, Y0 + y)) in PINKS and not apex(X0 + x, Y0 + y) for x in range(w)] for y in range(h)]
seen = [[False] * w for _ in range(h)]
keep = [[False] * w for _ in range(h)]
for y in range(h):
    for x in range(w):
        if not on[y][x] or seen[y][x]:
            continue
        stack, piece = [(x, y)], []
        seen[y][x] = True
        while stack:
            px, py = stack.pop()
            piece.append((px, py))
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    qx, qy = px + dx, py + dy
                    if 0 <= qx < w and 0 <= qy < h and on[qy][qx] and not seen[qy][qx]:
                        seen[qy][qx] = True
                        stack.append((qx, qy))
        if len(piece) > 3:
            for px, py in piece:
                keep[py][px] = True
xs = [x for y in range(h) for x in range(w) if keep[y][x]]
ys = [y for y in range(h) for x in range(w) if keep[y][x]]
box = (min(xs), min(ys), max(xs) + 1, max(ys) + 1)
logo = Image.new('RGBA', (box[2] - box[0], box[3] - box[1]), (0, 0, 0, 0))
for y in range(box[1], box[3]):
    for x in range(box[0], box[2]):
        if keep[y][x]:
            logo.putpixel((x - box[0], y - box[1]), title.getpixel((X0 + x, Y0 + y)) + (255,))
logo.save(os.path.join(out, 'logo.png'))

# The hero: the sprite layer of frame 700, around Quaid (x 140-171, lines 150-215), trimmed.
sprites = Image.open(os.path.join(src, 'sprites.png')).convert('RGBA').crop((140, 150, 172, 216))
hero = sprites.crop(sprites.getbbox())
hero.save(os.path.join(out, 'hero.png'))

street = Image.open(os.path.join(levels, 'a1.png')).convert('RGB')
street.crop((200, 0, 456, 208)).save(os.path.join(out, 'cover.png'))

# The share picture: the street x3 (400 px of it fill 1200), darkened; the logo x4, Quaid x4.
og = Image.new('RGB', (1200, 630), (17, 17, 17))
og.paste(street.crop((0, 0, 400, 208)).resize((1200, 624), Image.NEAREST), (0, 3))
og = Image.alpha_composite(og.convert('RGBA'), Image.new('RGBA', (1200, 630), (0, 0, 0, 160)))
big = logo.resize((logo.width * 4, logo.height * 4), Image.NEAREST)
og.alpha_composite(big, ((1200 - big.width) // 2, 120))
man = hero.resize((hero.width * 4, hero.height * 4), Image.NEAREST)
og.alpha_composite(man, ((1200 - man.width) // 2, 630 - man.height - 60))
og.convert('RGB').save(os.path.join(out, 'og.png'))

json.dump(
    {
        'logo': {'width': logo.width, 'height': logo.height},
        'hero': {'width': hero.width, 'height': hero.height},
        'cover': {'width': 256, 'height': 208},
    },
    open(os.path.join(out, 'art.json'), 'w'),
    indent=1,
)
print('logo', logo.size, 'hero', hero.size, 'og', og.size)
