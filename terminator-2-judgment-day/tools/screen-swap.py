#!/usr/bin/env python3
"""
Screen swap (STATUS §40): a photo into the repaintable part of an NES still screen.

The canvas (src/screen/export-canvas.ts → canvas.json + screen.png, the screen without the canvas's own
sprites, and original.png) lists background cells whose tile no other
cell uses and sprites whose tiles no other sprite uses, with their palettes. Every pixel of the photo's box gets
the nearest colour it is allowed — a cell's four background colours, plus a sprite's three over it — with error
diffusion, and the result is written back as tile pixels (result.json) for src/screen/apply.ts to patch into
CHR ROM, with a preview.

  python3 -I tools/screen-swap.py --canvas runs/title-swap/canvas.json --photo face.jpg \
      [--crop x,y,w,h] [--mirror] [--contrast 1.2] [--brightness 0] [--dither fs|none] --out runs/title-swap
"""
import argparse, json, os
from PIL import Image, ImageEnhance, ImageOps

ap = argparse.ArgumentParser()
ap.add_argument('--canvas', required=True)
ap.add_argument('--photo', required=True)
ap.add_argument('--crop', help='x,y,w,h of the photo to use (default: all, centred to the box)')
ap.add_argument('--box', help='x,y,w,h on the screen the photo fills (default: the canvas bounds)')
ap.add_argument('--mirror', action='store_true')
ap.add_argument('--parts', help='several pieces of the photo, each to its own place: "x,y,w,h>X,Y,W,H;..." '
                '(photo crop > screen box, filled to cover; later pieces over earlier ones). Replaces --crop/--box.')
ap.add_argument('--contrast', type=float, default=1.0)
ap.add_argument('--autolevels', type=float, default=0.0, help='stretch the levels, cutting this % at each end')
ap.add_argument('--equalize', action='store_true', help='each piece\'s histogram spread evenly (detail in a flat-lit face)')
ap.add_argument('--fit-palettes', help='only these background palettes (e.g. "3") for --fit-ramp')
ap.add_argument('--blank-palettes', help='cells of these background palettes are painted black, not with the photo '
                '(what is left of the old picture in its other colours)')
ap.add_argument('--black', type=float, default=0.0, help='photo pixels darker than this (0-255 brightness) are plain black, '
                'no dither — keeps a dark background from turning into dots')
ap.add_argument('--fit-ramp', type=float, default=0.0, metavar='PCT',
                help='per palette: the brightness of the photo\'s pixels on that palette\'s cells stretched to its colours '
                     '(PCT cut at each end) — a red face uses all its reds, a grey jacket all its greys')
ap.add_argument('--brightness', type=float, default=0.0, help='added to every channel, -255..255')
ap.add_argument('--gamma', type=float, default=1.0)
ap.add_argument('--dither', default='fs', choices=['fs', 'none'])
ap.add_argument('--match', default='rgb', choices=['rgb', 'luma'],
                help='luma: by brightness only — for a screen drawn in one hue\'s ramp (a red face, grey jacket)')
ap.add_argument('--plan', metavar='CELLS_JSON', help='only plan a layout: the screen\'s cells by how much of each the '
                'placed photo covers (non-black), best first, into this file — for export-canvas.ts --cells')
ap.add_argument('--erase', help='"x0,y0,x1,y1;...": boxes on the screen where the photo counts as black (stray specks)')
ap.add_argument('--out', required=True)
a = ap.parse_args()

cv = json.load(open(a.canvas))
base = Image.open(os.path.join(os.path.dirname(a.canvas), cv['background'])).convert('RGB')
W, H = cv['width'], cv['height']
rgb = lambda c: ((c >> 16) & 255, (c >> 8) & 255, c & 255)

# Who may change each pixel: the cell (its colours) and the sprite over it (its colours, index 0 transparent).
fixed_path = os.path.join(os.path.dirname(a.canvas), 'fixed.png')
fixed = Image.open(fixed_path).convert('L') if os.path.exists(fixed_path) else None
cell_at = {}
for i, c in enumerate(cv['cells']):
    for y in range(8):
        for x in range(8):
            X, Y = c['x'] + x, c['y'] + y
            if fixed and fixed.getpixel((X, Y)) > 0:
                continue  # a sprite that stays covers it: the cartridge shows the sprite there
            cell_at[(X, Y)] = i
sprite_at = {}
for j, s in enumerate(cv['sprites']):
    for y in range(s['h']):
        for x in range(8):
            p = (s['x'] + x, s['y'] + y)
            if p not in sprite_at and 0 <= p[0] < W and 0 <= p[1] < H:  # the lower OAM index (first listed) wins
                sprite_at[p] = j

xs = [c['x'] for c in cv['cells']] + [s['x'] for s in cv['sprites']]
ys = [c['y'] for c in cv['cells']] + [s['y'] for s in cv['sprites']]
bx, by = min(xs), min(ys)
bw, bh = max(x + 8 for x in xs) - bx, max([c['y'] + 8 for c in cv['cells']] + [s['y'] + s['h'] for s in cv['sprites']]) - by
if a.box:
    bx, by, bw, bh = map(int, a.box.split(','))

ph = Image.open(a.photo).convert('RGB')
if a.parts:
    # The pieces laid on a black screen; the box is then the whole screen (only the canvas's pixels count).
    canvas_img = Image.new('RGB', (W, H), (0, 0, 0))
    for part in a.parts.split(';'):
        src, dst = part.split('>')
        x, y, w, h = map(int, src.split(','))
        X, Y, Wd, Hd = map(int, dst.split(','))
        piece = ImageOps.fit(ph.crop((x, y, x + w, y + h)), (Wd, Hd), Image.LANCZOS)
        if a.autolevels:
            piece = ImageOps.autocontrast(piece, cutoff=a.autolevels)  # each piece its own levels
        if a.equalize:
            piece = ImageOps.equalize(piece)
        canvas_img.paste(piece, (X, Y))
    ph = canvas_img
    bx, by, bw, bh = 0, 0, W, H
    a.crop = None
if a.plan:
    # The photo's pieces laid on the screen, then each 8x8 cell's share of non-black pixels.
    lum = ph.convert('L')
    cov = []
    for ty in range(30):
        for tx in range(32):
            n = sum(1 for y in range(8) for x in range(8) if lum.getpixel((tx * 8 + x, ty * 8 + y)) > 24)
            if n:
                cov.append((n, tx, ty))
    cov.sort(reverse=True)
    json.dump([[tx, ty] for n, tx, ty in cov], open(a.plan, 'w'))
    print(f'plan: {len(cov)} cells with some of the photo -> {a.plan}')
    raise SystemExit
if a.crop:
    x, y, w, h = map(int, a.crop.split(','))
    ph = ph.crop((x, y, x + w, y + h))
if a.mirror:
    ph = ImageOps.mirror(ph)
ph = ImageOps.fit(ph, (bw, bh), Image.LANCZOS, centering=(0.5, 0.5))
if a.autolevels:
    ph = ImageOps.autocontrast(ph, cutoff=a.autolevels)
if a.contrast != 1.0:
    ph = ImageEnhance.Contrast(ph).enhance(a.contrast)
if a.erase:
    # Boxes on the screen where the photo is taken as plain black (stray light off the photo's background).
    from PIL import ImageDraw
    dr = ImageDraw.Draw(ph)
    for b in a.erase.split(';'):
        x0, y0, x1, y1 = map(int, b.split(','))
        dr.rectangle((x0 - bx, y0 - by, x1 - bx - 1, y1 - by - 1), fill=(0, 0, 0))
target =[[list(ph.getpixel((x, y))) for x in range(bw)] for y in range(bh)]
for row in target:
    for p in row:
        for k in range(3):
            v = max(0.0, min(255.0, p[k] + a.brightness)) / 255.0
            p[k] = 255.0 * (v ** a.gamma)

LUMA = lambda c: 0.30 * c[0] + 0.59 * c[1] + 0.11 * c[2]
if a.fit_ramp:
    # Group the cells by their colours; per group, the photo's brightness there mapped onto the group's ramp.
    groups = {}
    only = set(map(int, a.fit_palettes.split(','))) if a.fit_palettes else None
    for i, c in enumerate(cv['cells']):
        if only is None or c['palette'] in only:
            groups.setdefault(tuple(c['colours']), []).append(i)
    for cols, idx in groups.items():
        lum = sorted(LUMA(rgb(x)) for x in cols[1:])
        lo_t, hi_t = lum[0] * 0.7, lum[-1]
        vals = []
        for i in idx:
            c = cv['cells'][i]
            for y in range(8):
                for x in range(8):
                    xx, yy = c['x'] + x - bx, c['y'] + y - by
                    if 0 <= xx < bw and 0 <= yy < bh:
                        vals.append(LUMA(target[yy][xx]))
        if len(vals) < 20:
            continue
        vals.sort()
        lo = vals[int(len(vals) * a.fit_ramp / 100)]
        hi = vals[min(len(vals) - 1, int(len(vals) * (1 - a.fit_ramp / 100)))]
        if hi - lo < 1:
            continue
        for i in idx:
            c = cv['cells'][i]
            for y in range(8):
                for x in range(8):
                    xx, yy = c['x'] + x - bx, c['y'] + y - by
                    if 0 <= xx < bw and 0 <= yy < bh:
                        p = target[yy][xx]
                        l = LUMA(p)
                        n = lo_t + (min(max(l, lo), hi) - lo) / (hi - lo) * (hi_t - lo_t)
                        k = n / l if l > 1 else 0
                        target[yy][xx] = [min(255, v * k) if l > 1 else n for v in p]

def dist(p, q):
    if a.match == 'luma':
        d = (0.30 * p[0] + 0.59 * p[1] + 0.11 * p[2]) - (0.30 * q[0] + 0.59 * q[1] + 0.11 * q[2])
        return d * d
    # weighted RGB (eyes are kinder to blue errors)
    dr, dg, db = p[0] - q[0], p[1] - q[1], p[2] - q[2]
    return 0.30 * dr * dr + 0.59 * dg * dg + 0.11 * db * db

# The photo's own brightness (before any fitting), for --black.
ph_l = [[0.30 * ph.getpixel((x, y))[0] + 0.59 * ph.getpixel((x, y))[1] + 0.11 * ph.getpixel((x, y))[2] for x in range(bw)] for y in range(bh)]
blank_pals = set(map(int, a.blank_palettes.split(','))) if a.blank_palettes else set()
# The choice per pixel: ('bg', index) or ('sp', index).
choice = {}
for yy in range(bh):
    rng = range(bw) if yy % 2 == 0 else range(bw - 1, -1, -1)
    for xx in rng:
        X, Y = bx + xx, by + yy
        if not (0 <= X < W and 0 <= Y < H):
            continue
        ci, si = cell_at.get((X, Y)), sprite_at.get((X, Y))
        if ci is None and si is None:
            continue
        if ci is not None and blank_pals and cv['cells'][ci]['palette'] in blank_pals:
            choice[(X, Y)] = ('bg', 0)
            continue
        options = []
        if ci is not None:
            options += [(('bg', k), rgb(col)) for k, col in enumerate(cv['cells'][ci]['colours'])]
        else:
            options.append((('keep', 0), base.getpixel((X, Y))))
        if si is not None:
            options += [(('sp', k), rgb(col)) for k, col in enumerate(cv['sprites'][si]['colours']) if k > 0]
        want = target[yy][xx]
        if a.black and ph_l[yy][xx] < a.black:
            # Dark in the photo: black, and no error passed on (the dots around a dark background).
            blk = [o for o in options if o[1] == (0, 0, 0)]
            if blk:
                choice[(X, Y)] = blk[0][0]
                continue
        best = min(options, key=lambda o: dist(want, o[1]))
        choice[(X, Y)] = best[0]
        if a.dither == 'fs':
            if a.match == 'luma':
                e = (0.30 * want[0] + 0.59 * want[1] + 0.11 * want[2]) - (0.30 * best[1][0] + 0.59 * best[1][1] + 0.11 * best[1][2])
                err = [e, e, e]
            else:
                err = [want[k] - best[1][k] for k in range(3)]
            step = 1 if yy % 2 == 0 else -1
            for dx, dy, w in ((step, 0, 7 / 16), (-step, 1, 3 / 16), (0, 1, 5 / 16), (step, 1, 1 / 16)):
                nx, ny = xx + dx, yy + dy
                if 0 <= nx < bw and 0 <= ny < bh:
                    for k in range(3):
                        target[ny][nx][k] += err[k] * w

def nearest_bg(ci, want):
    cols = [rgb(c) for c in cv['cells'][ci]['colours']]
    return min(range(4), key=lambda k: dist(want, cols[k]))

# Cells: each pixel's background index (under a sprite's colour: the nearest background colour of the photo).
cells_out = []
for i, c in enumerate(cv['cells']):
    rows = []
    for y in range(8):
        row = []
        for x in range(8):
            X, Y = c['x'] + x, c['y'] + y
            ch = choice.get((X, Y))
            if ch is None:
                row.append(0)  # outside the photo's box: black
            elif ch[0] == 'bg':
                row.append(ch[1])
            else:
                xx, yy = X - bx, Y - by
                row.append(nearest_bg(i, ph.getpixel((min(bw - 1, xx), min(bh - 1, yy)))))
        rows.append(row)
    cells_out.append({'tile': c['tile'], 'pixels': rows})

# Sprites: their pixels in the sprite's own orientation (flips undone), 0 where the background shows.
sprites_out = []
for j, s in enumerate(cv['sprites']):
    pix = [[0] * 8 for _ in range(s['h'])]
    for y in range(s['h']):
        for x in range(8):
            X, Y = s['x'] + x, s['y'] + y
            ch = choice.get((X, Y))
            v = ch[1] if ch and ch[0] == 'sp' and sprite_at.get((X, Y)) == j else 0
            sx = 7 - x if s['hflip'] else x
            sy = s['h'] - 1 - y if s['vflip'] else y
            pix[sy][sx] = v
    sprites_out.append({'n': s['n'], 'tile': s['tile'], 'h': s['h'], 'pixels': pix})

# A tile several cells share gets one pattern: the first cell's.
first = {}
for c in cells_out:
    if c['tile'] in first:
        c['pixels'] = first[c['tile']]
    else:
        first[c['tile']] = c['pixels']

json.dump({'cells': cells_out, 'sprites': sprites_out, 'box': [bx, by, bw, bh]}, open(os.path.join(a.out, 'result.json'), 'w'))

# Preview: drawn from the tiles written (what the cartridge will show): the cells, then the sprites over them.
prev = base.copy()
for i, c in enumerate(cv['cells']):
    for y in range(8):
        for x in range(8):
            X, Y = c['x'] + x, c['y'] + y
            if fixed and fixed.getpixel((X, Y)) > 0:
                continue
            prev.putpixel((X, Y), rgb(c['colours'][cells_out[i]['pixels'][y][x]]))
for j in range(len(cv['sprites']) - 1, -1, -1):
    s_, so = cv['sprites'][j], sprites_out[j]
    for y in range(s_['h']):
        for x in range(8):
            sx = 7 - x if s_['hflip'] else x
            sy = s_['h'] - 1 - y if s_['vflip'] else y
            v = so['pixels'][sy][sx]
            X, Y = s_['x'] + x, s_['y'] + y
            if v and X < W and Y < H:
                prev.putpixel((X, Y), rgb(s_['colours'][v]))
prev = prev.resize((W * 2, H * 2), Image.NEAREST)
prev.save(os.path.join(a.out, 'preview.png'))
side = Image.new('RGB', (W * 4 + 8, H * 2), (40, 40, 40))
orig_path = os.path.join(os.path.dirname(a.canvas), 'original.png')
before = Image.open(orig_path).convert('RGB') if os.path.exists(orig_path) else base
side.paste(before.resize((W * 2, H * 2), Image.NEAREST), (0, 0))
side.paste(prev, (W * 2 + 8, 0))
side.save(os.path.join(a.out, 'compare.png'))
print(f'{len(cells_out)} cells, {len(sprites_out)} sprites, box {bx},{by} {bw}x{bh} -> {a.out}/result.json, preview.png, compare.png')
