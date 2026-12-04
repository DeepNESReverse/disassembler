"""The maps for VGMaps (vgmaps.com, the atlas): one PNG per stage, 1:1, the background only (render.ts:
no status bar, no sprites, no run, no layers), a 16 px black strip under it with an ASCII caption,
named the atlas's way, all in one ZIP. Made, never sent.

    python3 src/vgmaps.py <out dir> <zip>

The caption is "Predator (NES) - <the stage as its card names it> - map by xrom.dev 2026", or
"xrom.dev 2026" where that does not fit (Pillow's default font at (4, h + 2), grey 200, as
posts/vgmaps/missing-games). Every file is checked: the picture above the strip is the map's own.
"""
import json
import os
import sys
import zipfile

from PIL import Image, ImageDraw, ImageFont

out_dir, zip_path = sys.argv[1], sys.argv[2]
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
levels = json.load(open(os.path.join(here, 'out/levels/maps.json')))['levels']
os.makedirs(out_dir, exist_ok=True)
font = ImageFont.load_default()
STRIP = 16
written = []
for lv in levels:
    src = Image.open(os.path.join(here, 'out/levels', lv['pieces'][0]['src'])).convert('RGB')
    w, h = src.size
    out = Image.new('RGB', (w, h + STRIP), (0, 0, 0))
    out.paste(src, (0, 0))
    text = f"Predator (NES) - {lv['label']} - map by xrom.dev 2026"
    draw = ImageDraw.Draw(out)
    if draw.textlength(text, font=font) + 8 > w:
        text = 'xrom.dev 2026'
    assert all(ord(c) < 128 for c in text)
    draw.text((4, h + 2), text, fill=(200, 200, 200), font=font)
    assert out.crop((0, 0, w, h)).tobytes() == src.tobytes(), lv['label']
    name = f"Predator-Level{lv['n']}-{lv['label'].replace(' ', '')}.png"
    out.save(os.path.join(out_dir, name), optimize=True)
    written.append((name, w, h, text))
with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as z:
    for name, *_ in written:
        z.write(os.path.join(out_dir, name), name)
for name, w, h, text in written:
    print(f'{name}\t{w} x {h}\t{text}')
print(f'{len(written)} maps -> {zip_path} ({os.path.getsize(zip_path) / 1e6:.2f} MB)')
