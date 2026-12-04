"""The game's art for xrom.dev (~/xrom/public/art/predator), made from the cartridge's own pieces only:
the word in the status bar's font, a piece of stage 1's map, an item box.

    python3 src/art.py <font.json> <out dir>

- logo.png: "PREDATOR" in the status bar's 8 x 8 font (row 3 of the nametable, $E5 = A, read from the
  CHR the bar is drawn with on frame 3 920), x3 by nearest pixels, the letters in the title colour and
  their edge darker, on nothing.
- hero.png: the LASER item box as the game draws it (out/levels/kinds/i03.png).
- cover.png: stage 1's map, x 760-1015 (the tree and the hut), 256 x 208.
- og.png (1200 x 630): stage 1's map darkened behind, the logo x6 and the chapters in the same font.
- art.json: the sizes, as the other games'.
"""
import json
import os
import sys

from PIL import Image

font_json, out = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(out, exist_ok=True)
TITLE = (248, 184, 0)     # NES $28
EDGE = (136, 20, 0)       # NES $06
ACCENT = (88, 216, 84)    # NES $2A


def word_image(px, scale, colour=TITLE, edge=EDGE):
    h, w = len(px), len(px[0])
    im = Image.new('RGBA', (w * scale, h * scale), (0, 0, 0, 0))
    for y in range(h):
        for x in range(w):
            v = px[y][x]
            if not v:
                continue
            c = colour if v == 3 else edge
            for dy in range(scale):
                for dx in range(scale):
                    im.putpixel((x * scale + dx, y * scale + dy), c + (255,))
    return im


font = json.load(open(font_json))
logo = word_image(font['px'], 3)
logo.save(os.path.join(out, 'logo.png'))

hero = Image.open(os.path.join(here, 'out/levels/kinds/i03.png')).convert('RGBA')
hero.save(os.path.join(out, 'hero.png'))

stage1 = Image.open(os.path.join(here, 'out/levels/stage-00.png')).convert('RGB')
cover = stage1.crop((760, 0, 1016, 208))
cover.save(os.path.join(out, 'cover.png'))

# The share picture: the map x3 (400 px of it fill 1200), darkened; the logo x6 at the top; the
# chapters' names in the same font under it.
back = stage1.crop((700, 0, 1100, 208)).resize((1200, 624), Image.NEAREST)
og = Image.new('RGB', (1200, 630), (17, 17, 17))
og.paste(back, (0, 3))
shade = Image.new('RGBA', (1200, 630), (0, 0, 0, 150))
og = Image.alpha_composite(og.convert('RGBA'), shade)
big = word_image(font['px'], 6)
og.alpha_composite(big, ((1200 - big.width) // 2, 150))
sub = json.load(open(os.path.join(os.path.dirname(font_json), 'font-sub.json')))
small = word_image(sub['px'], 3, ACCENT, (0, 80, 0))
og.alpha_composite(small, ((1200 - small.width) // 2, 150 + big.height + 60))
og.convert('RGB').save(os.path.join(out, 'og.png'))

json.dump({'logo': {'width': logo.width, 'height': logo.height}, 'hero': {'width': hero.width, 'height': hero.height}, 'cover': {'width': 256, 'height': 208}}, open(os.path.join(out, 'art.json'), 'w'), indent=1)
print('logo', logo.size, 'hero', hero.size, 'og', og.size)
