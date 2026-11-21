"""The bar's boss as the T-800 of the film, naked (STATUS §53): art/naked.png (ChatGPT over our sheet
art/sprites/t800.png — the same canvas, the frames where they were) made into sprites the script draws for it.

The sheet's geometry is tools/pose-sheet.py's (8 columns, 6x, a gap of 24, each frame centred in its cell, bottoms
together) over runs/poses/t800/*.png, so each frame of the art is read on its own frame's 6-pixel grid (the centre of
each block), round its game picture with a margin (the art may reach out of it). Colours: transparent empty; to the
nearest of black, skin $26 (#FF7561) and white $20 — sprite palette 3 in the bar (0F 26 20: indexes 1, 2, 3); the hair's
dark teal and greys go black. 8 x 8 cells (the grid's origin of 64 with the fewest sprites and no row over 8), most
drawn pixels first (the script places them in that order). Their place is against the game's picture's top-left (the
game's sprites as laid, runs/poses/t800/layout.json) — the script finds that from the game's own sprites each frame,
and mirrors ours when the game's are flipped. Tiles packed into 1 KB banks (BANKS, never shown in the bar:
src/experiments/level2-banks.ts 8400 9004), a frame wholly in one; tile 0 kept as bank $69's (the player lays it).
Out: runs/foe-skin.json, out/foe-skin.png (the game's, ours) and fceux/boss-skin.lua's FOE block.
  python3 tools/foe-skin.py [--art art/naked.png]
"""
import argparse
import json
import os

from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--art', default='art/naked.png')
ap.add_argument('--margin', type=int, default=4, help='game pixels round the game picture read from the art')
a = ap.parse_args()

SRC = 'runs/poses/t800'
SCALE, COLS, GAP = 6, 8, 24
BANKS = [0x64, 0x65, 0x67, 0x68, 0x6E, 0x6F]
KEEP = {0}
KEEP_BANK = 0x69
names = sorted(f[:-4] for f in os.listdir(SRC) if f.endswith('.png'))
layout = json.load(open(f'{SRC}/layout.json'))
game = {n: Image.open(f'{SRC}/{n}.png').convert('RGB') for n in names}
cw = max(im.width for im in game.values()) * SCALE
ch = max(im.height for im in game.values()) * SCALE
src = Image.open(a.art).convert('RGBA')
px = src.load()
RGB = {1: (0, 0, 0), 2: (0xFF, 0x75, 0x61), 3: (0xFF, 0xFF, 0xFF)}


def colour(p):
    if p[3] < 128:
        return 0
    rgb = p[:3]
    if max(rgb) < 70:  # black, the hair's dark teal
        return 1
    return min((1, 2, 3), key=lambda k: sum((u - v) ** 2 for u, v in zip(rgb, RGB[k])))


frames, previews = {}, []
for i, n in enumerate(names):
    g = game[n]
    w, h = g.width, g.height
    cx, cy = GAP + (i % COLS) * (cw + GAP), GAP + (i // COLS) * (ch + GAP)
    ox, oy = cx + (cw - w * SCALE) // 2, cy + ch - h * SCALE  # the frame's top-left on the sheet
    m = a.margin
    # game pixels from (-m, -m) to (w + m, h + m) against the picture's top-left, inside the frame's cell
    pix = {}
    for y in range(-m, h + m):
        for x in range(-m, w + m):
            X, Y = ox + x * SCALE + SCALE // 2, oy + y * SCALE + SCALE // 2
            if cx <= X < cx + cw and cy <= Y < cy + ch:
                v = colour(px[X, Y])
                if v:
                    pix[(x, y)] = v

    def cut(offx, offy):
        sprites = []
        for ty in range(-m - offy, h + m, 8):
            for tx in range(-m - offx, w + m, 8):
                cells = [[pix.get((tx + i2, ty + j), 0) for i2 in range(8)] for j in range(8)]
                k = sum(1 for r in cells for v in r if v)
                if k <= 1:
                    continue
                b = [0] * 16
                for j in range(8):
                    for i2 in range(8):
                        if cells[j][i2] & 1:
                            b[j] |= 0x80 >> i2
                        if cells[j][i2] & 2:
                            b[j + 8] |= 0x80 >> i2
                sprites.append({'dx': tx, 'dy': ty, 'tile': bytes(b).hex().upper(), 'n': k})
        return sprites

    def worth(sp):
        per = {}
        for s in sp:
            per[s['dy']] = per.get(s['dy'], 0) + 1
        return (max(per.values()) > 8, len(sp), max(per.values()))
    sprites = min((cut(x, y) for x in range(8) for y in range(8)), key=worth)
    sprites.sort(key=lambda s: -s['n'])
    frames[n] = {'w': w, 'h': h, 'sprites': sprites, 'top': min(s['dy'] for s in sprites)}
    # preview: the game's frame and ours, side by side on the bar's dark
    pw, ph = w + 2 * m + 16, h + 2 * m + 16
    pv = Image.new('RGB', (pw * 2 + 4, ph), (40, 40, 40))
    pv.paste(g.convert('RGBA'), (m + 8, m + 8), Image.eval(g.convert('L'), lambda v: 255))
    for yy in range(h):
        for xx in range(w):
            if g.getpixel((xx, yy)) == (255, 0, 255):
                pv.putpixel((m + 8 + xx, m + 8 + yy), (40, 40, 40))
    for s in sprites:
        b = bytes.fromhex(s['tile'])
        for j in range(8):
            for i2 in range(8):
                v = ((b[j] >> (7 - i2)) & 1) | (((b[j + 8] >> (7 - i2)) & 1) << 1)
                X, Y = pw + 4 + m + 8 + s['dx'] + i2, m + 8 + s['dy'] + j
                if v and 0 <= X < pv.width and 0 <= Y < ph:
                    pv.putpixel((X, Y), RGB[v])
    previews.append(pv.resize((pv.width * 4, pv.height * 4), Image.NEAREST))

# Banks: frames in order, each wholly in one bank (its tiles shared with the bank's others), up to 63 a bank.
banks, at = [[]], {}
for n in names:
    need = {s['tile'] for s in frames[n]['sprites']}
    cur = banks[-1]
    if len(set(cur) | need) > 64 - len(KEEP):
        banks.append([])
        cur = banks[-1]
    for t in need:
        if t not in cur:
            cur.append(t)
    at[n] = len(banks) - 1
assert len(banks) <= len(BANKS), len(banks)
numbers = [t for t in range(64) if t not in KEEP]
for n in names:
    bank = banks[at[n]]
    frames[n]['bank'] = BANKS[at[n]]
    for s in frames[n]['sprites']:
        s['tile_no'] = numbers[bank.index(s['tile'])]
    per = {}
    for s in frames[n]['sprites']:
        per[s['dy']] = per.get(s['dy'], 0) + 1
    print(f'${n}: {len(frames[n]["sprites"])} sprites (the game had {len(layout[n.lstrip("0") or "0"])}), at most {max(per.values())} in a row, bank {BANKS[at[n]]:02X}')

os.makedirs('out', exist_ok=True)
sheet = Image.new('RGB', (max(p.width for p in previews) * 4 + 12, ((len(previews) + 3) // 4) * (max(p.height for p in previews) + 4)), (20, 20, 20))
PW, PH = max(p.width for p in previews), max(p.height for p in previews)
for k, p in enumerate(previews):
    sheet.paste(p, ((k % 4) * (PW + 4), (k // 4) * (PH + 4)))
sheet.save('out/foe-skin.png')
json.dump({'frames': frames, 'banks': [BANKS[i] for i in range(len(banks))]}, open('runs/foe-skin.json', 'w'))

# The script's block: per T-800 frame its bank, its picture's width (for the mirror), its sprites "dx,dy,tile;…";
# the banks' bytes { offset, ours, the game's } — lent while the bar is on.
rom = open(os.path.expanduser('~/roms/dendy/nes/Terminator 2 - Judgment Day (USA).nes'), 'rb').read()
chr0 = 16 + rom[4] * 16384
lines = ['-- NAKED BEGIN (written by tools/foe-skin.py from art/naked.png — not by hand)',
         '-- The bar\'s boss as the naked T-800: per T-800 frame its bank (R2), the game picture\'s width, its top row, its',
         '-- sprites "dx,dy,tile;…" (palette 3, against the game picture\'s top-left); the banks { offset, ours, the game\'s }.',
         'local NAKED_FRAMES = {']
for n in names:
    fr = frames[n]
    sp = ';'.join(f"{s['dx']},{s['dy']},{s['tile_no']}" for s in fr['sprites'])
    lines.append(f'  [0x{int(n, 16):02X}] = {{bank = 0x{fr["bank"]:02X}, w = {fr["w"]}, top = {fr["top"]}, sprites = "{sp}"}},')
lines += ['}', 'local NAKED_CHR = {']
for k, tiles in enumerate(banks):
    off = chr0 + BANKS[k] * 0x400
    data = bytearray(rom[off:off + 0x400])
    keep = rom[chr0 + KEEP_BANK * 0x400: chr0 + KEEP_BANK * 0x400 + 0x400]
    for t in KEEP:
        data[t * 16:t * 16 + 16] = keep[t * 16:t * 16 + 16]
    for j, t in enumerate(tiles):
        data[numbers[j] * 16: numbers[j] * 16 + 16] = bytes.fromhex(t)
    lines.append(f'  {{0x{off:X}, "{bytes(data).hex().upper()}", "{rom[off:off + 0x400].hex().upper()}"}},')
lines += ['}', '-- NAKED END']
path = 'fceux/boss-skin.lua'
s = open(path).read()
block = '\n'.join(lines)
if '-- NAKED BEGIN' in s:
    s = s[:s.index('-- NAKED BEGIN')] + block + s[s.index('-- NAKED END') + len('-- NAKED END'):]
else:
    k = s.index('-- BIKE BEGIN')
    s = s[:k] + block + '\n' + s[k:]
open(path, 'w').write(s)
print(f'{len(banks)} banks; runs/foe-skin.json, out/foe-skin.png, {path} NAKED block')
