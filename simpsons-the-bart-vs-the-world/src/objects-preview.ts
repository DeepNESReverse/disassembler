/**
 * The Objects chapter's card on xrom.dev (after Terminator 2's): the table's characters and things
 * worth a look, once each, as the table has them (out/levels/kinds.json, src/objects-table.ts) — Bart,
 * the two bosses, enemies of the four worlds, Homer, Lisa and Maggie, the items Bart takes — in a grid
 * on the site's dark, seven to a row, ×2 with the pixels kept sharp → <dir>/objects.webp (960 × 544,
 * the other cards' size).
 *   node --experimental-strip-types --no-warnings src/objects-preview.ts <dir>
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'out/art');
const PICK = [
  'kinds/bart.png', 'kinds/07-2a-Egypt.png', 'kinds/0b-2e-NorthPole.png', 'kinds/13-4f-Egypt.png', 'kinds/0e-5e-China.png', 'kinds/08-54-China.png', 'kinds/0a-39-Egypt.png',
  'kinds/0f-10-Egypt.png', 'kinds/15-4c-Egypt.png', 'kinds/0e-00-Hollywood.png', 'kinds/11-68-Hollywood.png', 'kinds/0b-62-China.png', 'kinds/16-00-Hollywood.png', 'kinds/17-39-China.png',
  'items/0c600-01.png', 'items/0c600-03.png', 'items/0c600-04.png', 'items/08665-06.png', 'items/0c600-05.png', 'kinds/09-55-China.png', 'items/08665-4f.png',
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
