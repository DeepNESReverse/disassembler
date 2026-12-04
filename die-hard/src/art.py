"""The game's art for xrom.dev (~/xrom/public/art/die-hard), from the cartridge's own pictures only:
the title screen (src/shots.ts, no input) and the run's frames on the headless NES (src/previews.ts),
the maps.

    node --experimental-strip-types --no-warnings src/shots.ts runs/art "wait 200, every 60 t, wait 900"
    node --experimental-strip-types --no-warnings src/previews.ts ~/xrom/public/art/die-hard runs/art
    python3 src/art.py runs/art ~/xrom/public/art/die-hard

- logo.png: the title screen's DIE HARD (t-0009.png, before PUSH START blinks in), its blue ($12)
  alone, on nothing; x1, the page scales.
- hero.png: John on the 33rd floor, the sprite layer alone (previews.ts).
- cover.png: the roof's helipad, 256 x 208 of its map.
- og.png (1200 x 630): the roof's map x3 darkened, the logo x4 and John x6 over it.
- art.json: the sizes, as the other games'.
"""
import json
import os
import shutil
import sys

from PIL import Image

src, out = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
levels = os.path.join(here, 'out/levels')
os.makedirs(out, exist_ok=True)

BLUE = (0x30, 0x32, 0xEC)  # NES $12
title = Image.open(os.path.join(src, 't-0009.png')).convert('RGB')
pts = [(x, y) for y in range(0, 120) for x in range(256) if title.getpixel((x, y)) == BLUE]
x0, x1 = min(p[0] for p in pts), max(p[0] for p in pts) + 1
y0, y1 = min(p[1] for p in pts), max(p[1] for p in pts) + 1
logo = Image.new('RGBA', (x1 - x0, y1 - y0), (0, 0, 0, 0))
for x, y in pts:
    logo.putpixel((x - x0, y - y0), BLUE + (255,))
logo.save(os.path.join(out, 'logo.png'))

hero = Image.open(os.path.join(src, 'hero.png')).convert('RGBA')
# encodePng writes clear pixels as alpha 0 already; copy as it is.
hero.save(os.path.join(out, 'hero.png'))

roof = Image.open(os.path.join(levels, 'floor-7.png')).convert('RGB')
cover = roof.crop((128, 72, 384, 280))
cover.save(os.path.join(out, 'cover.png'))

og = Image.new('RGB', (1200, 630), (0, 0, 0))
bg = roof.crop((112, 60, 512, 270)).resize((1200, 630), Image.NEAREST)
og.paste(Image.blend(bg, Image.new('RGB', bg.size, (0, 0, 0)), 0.55), (0, 0))
L = logo.resize((logo.width * 4, logo.height * 4), Image.NEAREST)
og.paste(L, ((1200 - L.width) // 2, 70), L)
H = hero.resize((hero.width * 6, hero.height * 6), Image.NEAREST)
og.paste(H, ((1200 - H.width) // 2, 330), H)
og.save(os.path.join(out, 'og.png'))

json.dump(
    {
        'logo': {'width': logo.width, 'height': logo.height},
        'hero': {'width': hero.width, 'height': hero.height},
        'cover': {'width': cover.width, 'height': cover.height},
    },
    open(os.path.join(out, 'art.json'), 'w'),
    indent=1,
)
print(f'logo {logo.size}, hero {hero.size}, cover {cover.size} -> {out}')
