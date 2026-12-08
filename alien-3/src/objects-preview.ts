/**
 * The Objects chapter's card on xrom (as Terminator 2's src/objects-preview.ts): the table's kinds
 * once each (out/levels/kinds.json, src/kinds-public.ts) — Ripley, the boss, the aliens, the egg, a
 * prisoner, the lift, the items — in a grid on the site's dark, ×2 with the pixels kept sharp →
 * <dir>/objects.webp (960 × 544, the other cards' size).
 *   node --experimental-strip-types --no-warnings src/objects-preview.ts <dir>
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'out/art');
const PICK = ['slot 0', '$0D', '$02', '$0C', '$07', '$09', '$02.4', '$08', '$01', '$06', '$03', 'item 0', 'item 1', 'item 2', 'item 5', 'item 3', 'item 4'];
const kinds = JSON.parse(readFileSync('out/levels/kinds.json', 'utf8')).objects as { id: string; img: string }[];
const imgs = PICK.map((id) => kinds.find((k) => k.id === id)).filter(Boolean).map((k) => resolve('out/levels', k!.img.replace(/^kinds\//, 'kinds-xrom/')));
execFileSync('python3', ['-c', `
import sys
from PIL import Image
W, H, S, COLS = 480, 272, 2, 6
imgs = sys.argv[2:]
rows = -(-len(imgs) // COLS)
cw, ch = W / COLS, H / rows
can = Image.new('RGBA', (W, H), (17, 17, 17, 255))
for i, f in enumerate(imgs):
    im = Image.open(f).convert('RGBA')
    k = 2 if im.width * 2 <= cw - 4 and im.height * 2 <= ch - 4 else 1
    im = im.resize((im.width * k, im.height * k), Image.NEAREST)
    x = round((i % COLS) * cw + (cw - im.width) / 2); y = round((i // COLS) * ch + (ch - im.height) / 2)
    can.alpha_composite(im, (x, y))
can.resize((W * S, H * S), Image.NEAREST).convert('RGB').save(sys.argv[1], lossless=True)
`, resolve(out, 'objects.webp'), ...imgs]);
console.log(`${resolve(out, 'objects.webp')}: ${imgs.length} kinds`);
