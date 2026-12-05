"""xrom's card art for Sky Shark, cut from the game's own frames (src/experiments/art-frames.ts:
the headless NES, the pad script): the title screen's logo on a transparent backdrop, and a cover —
stage 1's field in flight over the jungle (lines 0-193, the status bar left out).

    node --experimental-strip-types --no-warnings src/experiments/art-frames.ts 18 1000
    python3 src/art.py ~/xrom/public/art/sky-shark      (logo.png, hero.png, cover.png, og.png, art.json)

The logo: the title screen's letters "SKYSHARK" (frame 18), cut to their box in lines 0-71, the
backdrop (black) made transparent. Prints the logo's two main colours for games.ts `art.colors`.
"""
import os
import sys
from collections import Counter

from PIL import Image

out = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else 'out/art')
os.makedirs(out, exist_ok=True)
title = Image.open('runs/art/f-18.png').convert('RGBA')
band = title.crop((0, 0, 256, 72))
px = band.load()
for y in range(band.height):
    for x in range(band.width):
        r, g, b, a = px[x, y]
        if r + g + b < 30:
            px[x, y] = (0, 0, 0, 0)
# The ® mark at the right stays out: the box is the letters' (x < 224).
letters = band.crop((0, 0, 224, 72))
box = letters.getbbox()
logo = letters.crop(box)
logo.save(os.path.join(out, 'logo.png'), optimize=True)
colours = Counter(c[:3] for c in logo.getdata() if c[3])
print('logo', logo.size, 'colours', [('#%02x%02x%02x' % c, n) for c, n in colours.most_common(3)])

# The hero: the player's plane off the sprite layer alone (frame 1000, its box x 117-131, y 55-70),
# where no sprite pixel lies transparent.
plane = Image.open('runs/art/s-1000.png').convert('RGBA').crop((117, 55, 132, 71))
plane.putdata([(r, g, b, 0) if r + g + b == 0 else (r, g, b, 255) for r, g, b, a in plane.getdata()])
plane.save(os.path.join(out, 'hero.png'), optimize=True)
print('hero', plane.size)

field = Image.open('runs/art/f-1000.png').convert('RGB').crop((0, 0, 256, 194))
field.save(os.path.join(out, 'cover.png'), optimize=True)
print('cover', field.size)

# The share picture (games.ts gameShare: art/<slug>/og.png, 1200 x 630): the logo and the plane on
# the site's dark at the left, two pieces of the maps at the right (stages 2 and 4, the sea and the
# base), all at whole-pixel scales.
og = Image.new('RGB', (1200, 630), (17, 17, 17))
big = logo.resize((logo.width * 5 // 2, logo.height * 5 // 2), Image.NEAREST)
og.paste(big, (60, 190), big)
hero6 = plane.resize((plane.width * 6, plane.height * 6), Image.NEAREST)
og.paste(hero6, (60 + (big.width - hero6.width) // 2, 190 + big.height + 40), hero6)
for i, (n, y) in enumerate(((2, 2190), (4, 2442))):
    strip = Image.open(f'out/levels/stage-{n}.png').convert('RGB').crop((0, y, 256, y + 630))
    og.paste(strip, (640 + i * 280, 0))
og.save(os.path.join(out, 'og.png'), optimize=True)
import json
json.dump({'logo': {'width': logo.width, 'height': logo.height}, 'hero': {'width': plane.width, 'height': plane.height}, 'cover': {'width': 256, 'height': 194}}, open(os.path.join(out, 'art.json'), 'w'), indent=1)
print('og.png, art.json')
