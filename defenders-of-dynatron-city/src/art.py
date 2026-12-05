"""xrom's card art for Defenders of Dynatron City, cut from the game's own frames:
the title screen without the TAS (libs/kit/src/shots.ts: power on, no button, a shot every 90 frames —
t-0018 is frame 1 620, the heroes and the logo over the city), and the run's 6th Ave.

    node --experimental-strip-types --no-warnings libs/kit/src/shots.ts runs/title "every 90 t, wait 1800"
    python3 src/art.py ~/xrom/public/art/defenders-of-dynatron-city   (logo.png, hero.png, cover.png, og.png, art.json)

The logo: the letters "DEFENDERS of DYNATRON CITY" (x 166-250, y 104-186 of the title): its three
colours (red only beside the green and orange: the buildings behind are red too), and the black
that touches them (the letters' outline); everything else transparent.
The hero: Ms. Megawatt, the run's hero on the streets, as the game draws her (out/levels/kinds/k07.png,
objects-table.ts; menu `$E7` = 5 → kind `$07`, STATUS §5).
The cover: the run's frame 1 450 on 6th Ave, the field only (lines 0-191, the status bar left out):
    node --experimental-strip-types --no-warnings libs/kit/src/experiments/run-stills.ts 1450 --out runs/art
"""
import json
import os
import sys
from collections import Counter

from PIL import Image

out = os.path.expanduser(sys.argv[1] if len(sys.argv) > 1 else 'out/art')
os.makedirs(out, exist_ok=True)
LETTERS = {(180, 222, 120), (212, 136, 32), (219, 40, 0)}
title = Image.open('runs/title/t-0018.png').convert('RGBA')
band = title.crop((166, 104, 251, 187))
src = band.load()
w, h = band.size
# Red is the buildings' too: a red pixel counts only within 2 px of the letters' green or orange.
core = [[src[x, y][:3] in LETTERS - {(219, 40, 0)} for y in range(h)] for x in range(w)]
def near_core(x, y):
    return any(core[x + dx][y + dy] for dx in range(-2, 3) for dy in range(-2, 3) if 0 <= x + dx < w and 0 <= y + dy < h)
keep = [[core[x][y] or (src[x, y][:3] == (219, 40, 0) and near_core(x, y)) for y in range(h)] for x in range(w)]
logo = Image.new('RGBA', (w, h), (0, 0, 0, 0))
dst = logo.load()
for y in range(h):
    for x in range(w):
        c = src[x, y][:3]
        near = any(keep[x + dx][y + dy] for dx in (-1, 0, 1) for dy in (-1, 0, 1) if 0 <= x + dx < w and 0 <= y + dy < h)
        if keep[x][y] or (c == (0, 0, 0) and near):
            dst[x, y] = c + (255,)
logo = logo.crop(logo.getbbox())
logo.save(os.path.join(out, 'logo.png'), optimize=True)
colours = Counter(c[:3] for c in logo.getdata() if c[3] and c[:3] != (0, 0, 0))
print('logo', logo.size, 'colours', [('#%02x%02x%02x' % c, n) for c, n in colours.most_common(3)])

hero = Image.open('out/levels/kinds/k07.png').convert('RGBA')
hero = hero.crop(hero.getbbox())
hero.save(os.path.join(out, 'hero.png'), optimize=True)
print('hero', hero.size)

cover = Image.open('runs/art/f-01450.png').convert('RGB').crop((0, 0, 256, 192))
cover.save(os.path.join(out, 'cover.png'), optimize=True)
print('cover', cover.size)

# The share picture (1200 x 630): the logo and the hero on the site's dark at the left, a piece of the
# whole city (out/levels/city.png) at the right, all at whole-pixel scales.
og = Image.new('RGB', (1200, 630), (17, 17, 17))
big = logo.resize((logo.width * 3, logo.height * 3), Image.NEAREST)
og.paste(big, (60, 120), big)
hero4 = hero.resize((hero.width * 3, hero.height * 3), Image.NEAREST)
og.paste(hero4, (60 + big.width + 40, 120 + big.height - hero4.height), hero4)
city = Image.open('out/levels/city.png').convert('RGB')
og.paste(city.crop((600, 300, 600 + 560, 300 + 630)), (640, 0))
og.save(os.path.join(out, 'og.png'), optimize=True)
json.dump({'logo': {'width': logo.width, 'height': logo.height}, 'hero': {'width': hero.width, 'height': hero.height}, 'cover': {'width': 256, 'height': 192}}, open(os.path.join(out, 'art.json'), 'w'), indent=1)
print('og.png, art.json')
