/**
 * The Objects chapter's card on xrom.dev (after TMNT's): the table's characters and things
 * worth a look, once each, as the table has them (out/levels/kinds.json, src/objects-table.ts) —
 * Jackie, the bosses, the master and his sister, the enemies, a frog and the items — in a grid on the
 * site's dark, seven to a row, ×2 with the pixels kept sharp → <dir>/objects.webp (960 × 544).
 *   node --experimental-strip-types --no-warnings src/objects-preview.ts <dir>
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'out/art');
const PICK = [
  'kinds/hero.png', 'kinds/06.png', 'kinds/0c.png', 'kinds/0d.png', 'kinds/18.png', 'kinds/19.png', 'kinds/20.png',
  'kinds/23.png', 'kinds/26.png', 'kinds/1d.png', 'kinds/57.png', 'kinds/41.png', 'kinds/3f.png', 'kinds/3a.png',
  'kinds/7a.png', 'kinds/72.png', 'kinds/27.png', 'kinds/51.png', 'kinds/67.png', 'kinds/3b.png', 'kinds/7f.png',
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
