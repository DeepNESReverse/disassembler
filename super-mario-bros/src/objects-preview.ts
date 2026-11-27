/**
 * The Objects chapter's card on xrom.dev (after Mighty Final Fight's): the table's best known
 * characters and things, once each, as the table has them (out/levels/kinds.json,
 * src/objects-table.ts) — Mario small, big and fire, the power-ups, the enemies one knows the game
 * by, Bowser, Toad and the princess — in a grid on the site's dark, seven to a row, ×2 with the
 * pixels kept sharp → <dir>/objects.webp (960 × 544).
 *   node --experimental-strip-types --no-warnings src/objects-preview.ts <dir>
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'out/art');
const PICK = [
  'kinds/h0.png', 'kinds/h1.png', 'kinds/h2.png', 'kinds/i0.png', 'kinds/i1.png', 'kinds/i2.png', 'kinds/i3.png',
  'kinds/t06.png', 'kinds/t00.png', 'kinds/t0e.png', 'kinds/t05.png', 'kinds/t11.png', 'kinds/t0d.png', 'kinds/t07.png',
  'kinds/t03.png', 'kinds/t02.png', 'kinds/t0b.png', 'kinds/t12.png', 'kinds/t2d.png', 'kinds/t35.png', 'kinds/t35p.png',
];
const kinds = JSON.parse(readFileSync('out/levels/kinds.json', 'utf8')).objects as { img: string }[];
const missing = PICK.filter((p) => !kinds.some((k) => k.img === p));
if (missing.length) throw new Error(`not in kinds.json: ${missing.join(' ')}`);
const imgs = PICK.map((p) => resolve('out/levels', p));
execFileSync('python3', ['-c', `
import sys
from PIL import Image
W, H, S, COLS = 480, 272, 2, 7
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
