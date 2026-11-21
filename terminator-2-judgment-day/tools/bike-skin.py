"""The boss on the bike of level 2 (STATUS §49): art/bike_level2.png (five poses, the order of $01C-$020, drawn by
ChatGPT over our sheet art/sprites/t800-bike.png; transparent round them) made into sprites the game can draw in the T-800's place.

Each pose is cut out (columns of non-white), scaled down to the game's size (each to its game frame's width,
runs/poses/bike-all/0XX.png) and placed over the game's frame where its
dark pixels best cover the game's (a search of a few pixels round the bottoms' centres), in game pixels relative
to the slot's place (runs/bike-frames.json: the game's sprites' dx/dy). Colours to the nearest of black $0F, the
greys $00 $10 (sprite palette 0 on level 2: 0F 10 00 → indexes 3, 1, 2) and blue $11, skin $36 (palette 3 as the
script loads it there: 0F 36 11 → black 1, skin 2, blue 3); white and near-white is empty. 8 x 8 cells (the grid's origin
the one of 64 with the fewest sprites and none over 8 in a row): a cell's greys go to a palette-0 sprite, its skin and blue to a palette-3 sprite (two sprites on
one cell where it has both), its black to the palette-0 one if there is one. Tiles numbered in the pose's own 1 KB
bank (R2: 00-3F) round 00-04 and 2B, which the bank keeps as the game's $3E (other objects draw them from R2).
Out: runs/bike-skin.json { frames: { "1c": { sprites: [{dx, dy, tile, pal}], tiles: [hex 16 bytes], top } } } and
out/bike-skin.png (each pose: the game's, ours, ours over the game's — 6x).
  python3 tools/bike-skin.py [--art art/bike_level2.png]
"""
import argparse
import json
import os

from PIL import Image

ap = argparse.ArgumentParser()
ap.add_argument('--art', default='art/bike_level2.png')
ap.add_argument('--dark', type=int, default=235, help='brighter than this on all channels is the empty background')
ap.add_argument('--one', action='store_true', help='one scale for all the poses')
ap.add_argument('--mix', type=int, default=6, help='a cell with fewer pixels than this of the other palette draws them in its own')
ap.add_argument('--min-pixels', type=int, default=1, help='a sprite with this many drawn pixels or fewer is left out')
a = ap.parse_args()

FRAMES = ['1c', '1d', '1e', '1f', '20']
KEEP = {0, 1, 2, 3, 4, 0x2B}
GAME_BANK = 0x3E  # R2 on level 2 ($B3): the T-800's bike, the sparks' and the gates' tiles
layouts = json.load(open('runs/bike-frames.json'))
NES = {0x0F: (0, 0, 0), 0x00: (102, 102, 102), 0x10: (173, 173, 173), 0x11: (21, 95, 217), 0x36: (255, 204, 197)}
COLS = [0x0F, 0x00, 0x10, 0x11, 0x36]
# palette-0 indexes (0F 10 00) and palette-3 indexes (0F 36 11)
P0 = {0x10: 1, 0x00: 2, 0x0F: 3}
P3 = {0x0F: 1, 0x36: 2, 0x11: 3}

# (transparent, or white and near-white on an opaque picture, is empty: alpha under 128 is dropped to white)
src = Image.open(a.art).convert('RGBA')
art = Image.new('RGB', src.size, (255, 255, 255))
art.paste(src, (0, 0), src.split()[3].point(lambda v: 255 if v >= 128 else 0))
W, H = art.size
apx = art.load()
empty = lambda p: min(p) > a.dark
cols = [any(not empty(apx[x, y]) for y in range(0, H, 2)) for x in range(W)]
# the poses: runs of filled columns (gaps under 6 px joined), the five widest
runs, x = [], 0
while x < W:
    if cols[x]:
        s = x
        while x < W and (cols[x] or any(cols[x:x + 6])):
            x += 1
        runs.append((s, x))
    x += 1
runs = sorted(sorted(runs, key=lambda r: r[1] - r[0], reverse=True)[:5])
assert len(runs) == 5, runs
poses = []
for x0, x1 in runs:
    ys = [y for y in range(H) if any(not empty(apx[x, y]) for x in range(x0, x1, 2))]
    poses.append((x0, ys[0], x1, ys[-1] + 1))

game = {}
for f in FRAMES:
    im = Image.open(f'runs/poses/bike-all/0{f}.png').convert('RGB')
    sp = layouts[f]['sprites']
    game[f] = (im, min(s['dx'] for s in sp), min(s['dy'] for s in sp))
# (each pose its own scale: ChatGPT drew them at different sizes; the length of the game's frame kept — the rider
# may stand taller. --one: the median of them for all)
scales = [(p[2] - p[0]) / game[f][0].width for p, f in zip(poses, FRAMES)]
scale = sorted(scales)[2]


def nearest(p):
    if empty(p):
        return None
    return min(COLS, key=lambda c: sum((u - v) ** 2 for u, v in zip(p, NES[c])))


out = {'scales': scales, 'frames': {}}
previews = []
for (x0, y0, x1, y1), f, own in zip(poses, FRAMES, scales):
    scale = scale if a.one else own
    gw, gh = round((x1 - x0) / scale), round((y1 - y0) / scale)
    # each game pixel from the art's pixel at its centre
    pix = [[nearest(apx[min(x1 - 1, int(x0 + (i + 0.5) * scale)), min(y1 - 1, int(y0 + (j + 0.5) * scale))]) for i in range(gw)] for j in range(gh)]
    gim, gx0, gy0 = game[f]
    gp = gim.load()
    gdark = {(i, j) for j in range(gim.height) for i in range(gim.width) if gp[i, j] != (255, 0, 255)}
    # place: bottoms' centres together, then the best cover of the game's pixels by ours within a few pixels
    bx = gx0 + (gim.width - gw) // 2
    by = gy0 + gim.height - gh
    best = None
    for ddx in range(-6, 7):
        for ddy in range(-4, 5):
            ox, oy = bx + ddx, by + ddy
            ours = {(i + ox - gx0, j + oy - gy0) for j in range(gh) for i in range(gw) if pix[j][i] is not None}
            score = len(ours & gdark) - 0.3 * len(ours ^ gdark)
            if best is None or score > best[0]:
                best = (score, ox, oy)
    _, ox, oy = best
    def cut(offx, offy):
        """The cells from (-offx, -offy): sprites and tiles."""
        sprites, tiles = [], []
        px_at = lambda x, y: pix[y][x] if 0 <= y < gh and 0 <= x < gw else None
        for cy in range(-offy, gh, 8):
            for cx in range(-offx, gw, 8):
                cell = [[px_at(cx + i, cy + j) for i in range(8)] for j in range(8)]
                flat = [c for row in cell for c in row if c is not None]
                if not flat:
                    continue
                n0 = sum(1 for c in flat if c in (0x00, 0x10))
                n3 = sum(1 for c in flat if c in (0x11, 0x36))
                # (a cell with a little of the other palette — under MIX pixels — draws it in its own: skin and blue
                # as the greys of their brightness on a bike cell, the greys as black on a rider's: one sprite, not two
                # — near a truck or a gate the OAM has no room for many)
                if n0 and n3 and min(n0, n3) < a.mix:
                    keep3 = n3 > n0
                    cell = [[(c if c is None or c == 0x0F else (c if (c in (0x11, 0x36)) == keep3 else (0x0F if keep3 else (0x10 if c == 0x36 else 0x00)))) for c in row] for row in cell]
                    flat = [c for row in cell for c in row if c is not None]
                has0 = any(c in (0x00, 0x10) for c in flat)
                has3 = any(c in (0x11, 0x36) for c in flat)
                if not has0 and not has3:
                    has0 = True  # all black
                for pal, take in ((0, has0), (3, has3)):
                    if not take:
                        continue
                    idx = P0 if pal == 0 else P3
                    rows = []
                    for row in cell:
                        r = []
                        for c in row:
                            if c is None:
                                r.append(0)
                            elif c == 0x0F:
                                r.append(idx[0x0F] if (pal == 0 or not has0) else 0)
                            else:
                                r.append(idx.get(c, 0))
                        rows.append(r)
                    # (a sprite of MIN_PIXELS or fewer drawn pixels is left out: a speck, and a sprite more on its lines)
                    if sum(1 for r in rows for v in r if v) <= a.min_pixels:
                        continue
                    b = [0] * 16
                    for j in range(8):
                        for i in range(8):
                            v = rows[j][i]
                            if v & 1:
                                b[j] |= 0x80 >> i
                            if v & 2:
                                b[j + 8] |= 0x80 >> i
                    key = bytes(b).hex().upper()
                    t = tiles.index(key) if key in tiles else (tiles.append(key) or len(tiles) - 1)
                    sprites.append({'dx': ox + cx, 'dy': oy + cy, 'tile': t, 'pal': pal, 'n': sum(1 for r in rows for v in r if v)})
        return sprites, tiles

    # (the grid's origin: of the 64, the one with no row of cells over 8 sprites — the PPU draws 8 on a line — and
    # the fewest sprites)
    def worth(c):
        per = {}
        for sp in c[0]:
            per[sp['dy']] = per.get(sp['dy'], 0) + 1
        return (max(per.values()) > 8, len(c[0]), max(per.values()))
    sprites, tiles = min((cut(i, j) for i in range(8) for j in range(8)), key=worth)
    # (most drawn pixels first: the script places them in that order, and when the OAM is short — a truck, a gate
    # beside — the sparsest go without)
    sprites.sort(key=lambda sp: -sp['n'])
    # (our tiles numbered round the ones other objects draw from R2 on level 2 — the sparks 0 1 2 4 (kind 9), the
    # gates' and the truck's 2B (kinds 27, 34: src/experiments level-2 R2 users) — which the bank keeps as the game's $3E)
    numbers = [t for t in range(64) if t not in KEEP]
    assert len(tiles) <= len(numbers), (f, len(tiles))
    for sp in sprites:
        sp['tile'] = numbers[sp['tile']]
    tiles = {numbers[k]: v for k, v in enumerate(tiles)}
    rows = {}
    for s in sprites:
        rows[s['dy']] = rows.get(s['dy'], 0) + 1
    out['frames'][f] = {'sprites': sprites, 'tiles': tiles, 'top': min(s['dy'] for s in sprites), 'perRow': max(rows.values())}
    print(f'${f}: {len(sprites)} sprites ({sum(1 for s in sprites if s["pal"] == 3)} palette 3), {len(tiles)} tiles, at most {max(rows.values())} in a row of cells; the game had {len(layouts[f]["sprites"])}')
    # preview: the game's, ours, ours over the game's — in the game's frame of reference
    X0, Y0 = min(gx0, ox) - 2, min(gy0, oy) - 2
    X1, Y1 = max(gx0 + gim.width, ox + gw) + 2, max(gy0 + gim.height, oy + gh) + 2
    pw, ph = X1 - X0, Y1 - Y0
    road = (168, 168, 168)
    a1 = Image.new('RGB', (pw, ph), road)
    a1.paste(gim.convert('RGBA'), (gx0 - X0, gy0 - Y0), Image.eval(gim.convert('L'), lambda v: 255).point(lambda v: v))
    for j in range(gim.height):
        for i in range(gim.width):
            if gp[i, j] == (255, 0, 255):
                a1.putpixel((gx0 - X0 + i, gy0 - Y0 + j), road)
    a2 = Image.new('RGB', (pw, ph), road)
    pal_rgb = {0: {1: NES[0x10], 2: NES[0x00], 3: NES[0x0F]}, 3: {1: NES[0x0F], 2: NES[0x36], 3: NES[0x11]}}
    for s in sprites:
        b = bytes.fromhex(tiles[s['tile']])
        for j in range(8):
            for i in range(8):
                v = ((b[j] >> (7 - i)) & 1) | (((b[j + 8] >> (7 - i)) & 1) << 1)
                if v:
                    a2.putpixel((s['dx'] - X0 + i, s['dy'] - Y0 + j), pal_rgb[s['pal']][v])
    a3 = a1.copy()
    for j in range(ph):
        for i in range(pw):
            q = a2.getpixel((i, j))
            if q != road:
                a3.putpixel((i, j), q)
    row = Image.new('RGB', (pw * 3 + 8, ph), (60, 60, 60))
    for k, im in enumerate((a1, a2, a3)):
        row.paste(im, (k * (pw + 4), 0))
    previews.append(row.resize((row.width * 6, row.height * 6), Image.NEAREST))
os.makedirs('out', exist_ok=True)
sheet = Image.new('RGB', (max(p.width for p in previews), sum(p.height + 12 for p in previews)), (40, 40, 40))
y = 0
for p in previews:
    sheet.paste(p, (0, y))
    y += p.height + 12
sheet.save('out/bike-skin.png')
json.dump(out, open('runs/bike-skin.json', 'w'))
json.dump(out, open('runs/bike-skin.json', 'w'))
print('scales', [round(v, 2) for v in scales], '-> runs/bike-skin.json, out/bike-skin.png')

# The script's data (fceux/boss-skin.lua between `-- BIKE BEGIN` / `-- BIKE END`): each pose's bank (1 KB never shown
# on level 2: src/experiments/level2-banks.ts), its sprites and its top row; the banks' bytes as runs { file offset,
# ours, the game's } — lent while level 2 is on.
# (70-74: never shown on level 2, and no screen's — 60 61 are the ending's picture, §57)
BANKS = {'1c': 0x70, '1d': 0x71, '1e': 0x72, '1f': 0x73, '20': 0x74}
rom = open(os.path.expanduser('~/roms/dendy/nes/Terminator 2 - Judgment Day (USA).nes'), 'rb').read()
chr0 = 16 + rom[4] * 16384
lines = ['-- BIKE BEGIN (written by tools/bike-skin.py from art/bike_level2.png — not by hand)',
         '-- Level 2\'s T-800 on the bike drawn as the boss: per frame its bank (R2), its top row, its sprites "dx,dy,tile,pal;…"',
         '-- (relative to the slot\'s place $0467/$0487); the banks\' bytes { offset, ours, the game\'s }, lent on level 2.',
         'local BIKE_FRAMES = {']
runs = []
for f in FRAMES:
    fr = out['frames'][f]
    sp = ';'.join(f"{s['dx']},{s['dy']},{s['tile']},{s['pal']}" for s in fr['sprites'])
    lines.append(f'  [0x{f.upper()}] = {{bank = 0x{BANKS[f]:02X}, top = {fr["top"]}, sprites = "{sp}"}},')
    at = chr0 + BANKS[f] * 0x400
    # (the whole bank: the game's $3E's tiles where we keep them, ours at their numbers)
    bank = bytearray(rom[chr0 + GAME_BANK * 0x400: chr0 + GAME_BANK * 0x400 + 0x400])
    for t, hexs in fr['tiles'].items():
        bank[int(t) * 16: int(t) * 16 + 16] = bytes.fromhex(hexs)
    runs.append(f'  {{0x{at:X}, "{bytes(bank).hex().upper()}", "{rom[at:at + 0x400].hex().upper()}"}},')
lines += ['}', 'local BIKE_CHR = {'] + runs + ['}', '-- BIKE END']
path = 'fceux/boss-skin.lua'
src = open(path).read()
block = '\n'.join(lines)
if '-- BIKE BEGIN' in src:
    a0, a1 = src.index('-- BIKE BEGIN'), src.index('-- BIKE END') + len('-- BIKE END')
    src = src[:a0] + block + src[a1:]
else:
    # (first time: before the drawer's hooks, which read it)
    k = src.index('local BAR, R2 = 2, 3')
    src = src[:k] + block + '\n' + src[k:]
open(path, 'w').write(src)
print(path, ': BIKE block', sum(len(out['frames'][f]['tiles']) for f in FRAMES), 'tiles')
