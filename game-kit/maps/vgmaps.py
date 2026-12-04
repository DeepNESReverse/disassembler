"""The maps for VGMaps (vgmaps.com, the atlas), for any game from its out/levels/maps.json — no game
code (Predator's src/vgmaps.py made generic, 2026-12-05). Made, never sent; no letter.

    python3 libs/kit/maps/vgmaps.py [<out dir> <zip>]
      (default /Users/alex.m/battletoads_mega_hack copy/posts/vgmaps/<slug>/ and …/xrom-maps-<slug>.zip)

One PNG per page level, 1:1, the level's background only (the map's pieces as maps.json lays them,
on black where none lies: no status bar, no sprites, no run, no layers of ours), a 16 px black strip
under it with an ASCII caption "<Game> (NES) - <level as the game names it> - map by xrom.dev 2026",
or "xrom.dev 2026" where that does not fit (Pillow's default font at (4, h + 2), grey 200, as
posts/vgmaps/missing-games). Named the atlas's way: <GameNoSpaces>-Level<n>-<NameNoSpaces>.png.
Every file is checked: the picture above the strip is the map's own.

Run from the game's folder (game.json: `title`, `slug`; `maps.levels`, default out/levels).
"""
import json
import os
import re
import sys
import zipfile

from PIL import Image, ImageDraw, ImageFont

here = os.environ.get('GAME_DIR', os.getcwd())
game = json.load(open(os.path.join(here, 'game.json')))
levels_dir = os.path.join(here, (game.get('maps') or {}).get('levels', 'out/levels'))
posts = '/Users/alex.m/battletoads_mega_hack copy/posts/vgmaps'
out_dir = sys.argv[1] if len(sys.argv) > 2 else os.path.join(posts, game['slug'])
zip_path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(posts, f"xrom-maps-{game['slug']}.zip")

ASCII = {'’': "'", '‘': "'", '“': '"', '”': '"', '–': '-', '—': '-', '×': 'x', '…': '...'}


def ascii_of(s):
    s = ''.join(ASCII.get(c, c) for c in s)
    assert all(ord(c) < 128 for c in s), s
    return s


def squash(s):
    return re.sub(r'[^A-Za-z0-9]+', '', ascii_of(s))


levels = json.load(open(os.path.join(levels_dir, 'maps.json')))['levels']
os.makedirs(out_dir, exist_ok=True)
font = ImageFont.load_default()
STRIP = 16
written = []
for lv in levels:
    pieces = lv['pieces']
    if len(pieces) == 1:
        src = Image.open(os.path.join(levels_dir, pieces[0]['src'])).convert('RGB')
    else:
        src = Image.new('RGB', (round(lv['w']), round(lv['h'])), (0, 0, 0))
        for p in pieces:
            im = Image.open(os.path.join(levels_dir, p['src'])).convert('RGB')
            src.paste(im, (round(p.get('x', 0)), round(p.get('y', 0))))
    w, h = src.size
    out = Image.new('RGB', (w, h + STRIP), (0, 0, 0))
    out.paste(src, (0, 0))
    text = ascii_of(f"{game['title']} (NES) - {lv['label']} - map by xrom.dev 2026")
    draw = ImageDraw.Draw(out)
    if draw.textlength(text, font=font) + 8 > w:
        text = 'xrom.dev 2026'
    draw.text((4, h + 2), text, fill=(200, 200, 200), font=font)
    assert out.crop((0, 0, w, h)).tobytes() == src.tobytes(), lv['label']
    name = f"{squash(game['title'])}-Level{lv['n']}-{squash(lv['label'])}.png"
    out.save(os.path.join(out_dir, name), optimize=True)
    written.append((name, w, h, text))
with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
    for name, *_ in written:
        z.write(os.path.join(out_dir, name), name)
for name, w, h, text in written:
    print(f'{name}\t{w} x {h}\t{text}')
print(f'{len(written)} maps -> {zip_path} ({os.path.getsize(zip_path) / 1e6:.2f} MB)')
