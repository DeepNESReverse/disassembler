"""The game's art for xrom.dev (~/xrom/public/art/adventures-of-tom-sawyer), from the cartridge's own
pictures only: the title screen, a frame of FCEUX's run on this NES, the maps.

    node --experimental-strip-types --no-warnings src/shots.ts runs/art "wait 360, shot title"
    node --experimental-strip-types --no-warnings src/art-frames.ts runs/art
    python3 src/art.py runs/art <out dir>

- logo.png: the title's ADVENTURES OF TOM SAWYER (x 40-215, lines 28-151), every pixel but the sky's
  blue and the clouds' two colours, on nothing.
- hero.png: Tom standing on the deck, the sprite layer alone of run frame 700 (sprites.png).
- cover.png: stage 1's map at the passenger cabin, x 1340-1595, lines 32-239, 256 x 208.
- maps.webp: stage 1's deck, stage 3 and stage 5, 1024 px of each, one under the other, halved.
- og.png (1200 x 630): the title's sky and clouds behind (lines 152-239 cut away), the logo x3, Tom x4.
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

title = Image.open(os.path.join(src, 'title.png')).convert('RGB')
SKY = {(120, 124, 236), (236, 238, 236), (160, 214, 228)}
X0, Y0, X1, Y1 = 40, 28, 216, 152
logo = Image.new('RGBA', (X1 - X0, Y1 - Y0), (0, 0, 0, 0))
for y in range(Y0, Y1):
    for x in range(X0, X1):
        p = title.getpixel((x, y))
        if p not in SKY:
            logo.putpixel((x - X0, y - Y0), p + (255,))
logo = logo.crop(logo.getbbox())
logo.save(os.path.join(out, 'logo.png'))

sprites = Image.open(os.path.join(src, 'sprites.png')).convert('RGBA').crop((112, 145, 148, 192))
hero = sprites.crop(sprites.getbbox())
hero.save(os.path.join(out, 'hero.png'))

stage1 = Image.open(os.path.join(levels, 'stage-1.png')).convert('RGB')
stage1.crop((1340, 32, 1596, 240)).save(os.path.join(out, 'cover.png'))

rows = [
    stage1.crop((1000, 0, 2024, 240)),
    Image.open(os.path.join(levels, 'stage-3.png')).convert('RGB').crop((0, 0, 1024, 240)),
    Image.open(os.path.join(levels, 'stage-5.png')).convert('RGB').crop((0, 0, 1024, 240)),
]
can = Image.new('RGB', (1024, 240 * len(rows) + 8 * (len(rows) - 1)), (17, 17, 17))
for i, r in enumerate(rows):
    can.paste(r, (0, i * 248))
can.resize((512, can.height // 2), Image.NEAREST).save(os.path.join(out, 'maps.webp'), quality=82)

# The share picture: the title's sky (its top 152 lines, the words under them left out) x5 across.
sky = Image.new('RGB', (256, 152))
for y in range(152):
    for x in range(256):
        p = title.getpixel((x, y))
        sky.putpixel((x, y), p if p in SKY else (120, 124, 236))
og = sky.resize((1280, 760), Image.NEAREST).crop((40, 60, 1240, 690)).convert('RGBA')
big = logo.resize((logo.width * 3, logo.height * 3), Image.NEAREST)
og.alpha_composite(big, (150, (630 - big.height) // 2))
man = hero.resize((hero.width * 4, hero.height * 4), Image.NEAREST)
og.alpha_composite(man, (900, (630 - man.height) // 2 + 60))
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
