/**
 * The Objects chapter's card on xrom.dev (after RoboCop 3's): every row of the table once, as the
 * table has it (out/objects/kinds.json, src/objects-table.ts) — Charlie, the lion, the ball, the horse,
 * the trapeze, the monkey, the two fire rings, the money bag and the tower — in a row on the site's
 * dark, as large as the card lets each one be with its pixels kept sharp → <dir>/objects.webp
 * (960 × 544, the other cards' size).
 *   node --experimental-strip-types --no-warnings src/objects-preview.ts <dir>
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'out/art');
const kinds = JSON.parse(readFileSync('out/objects/kinds.json', 'utf8')).objects as { img: string; group: string }[];
// The tall ones (rings, tower, trapeze) first and last, so the row reads as a circus ring.
const ORDER = ['kinds/255-1.png', 'kinds/6-all.png', 'kinds/8-1.png', 'kinds/4-1.png', 'kinds/254-1.png', 'kinds/4-2.png', 'kinds/18-2.png', 'kinds/9-3.png', 'kinds/19-4.png', 'kinds/254-5.png'];
const missing = ORDER.filter((p) => !kinds.some((k) => k.img === p));
if (missing.length || ORDER.length !== kinds.length) throw new Error(`the card and kinds.json differ: ${missing.join(' ')}`);
const imgs = ORDER.map((p) => resolve('out/objects', p));
execFileSync('python3', ['-c', `
import sys
from PIL import Image
# One scale for all (×3), so the lion stays as big beside the ring as in the game; 320 × 181 NES
# pixels laid out, then centred on the 960 × 544 card.
W, H, S, COLS = 320, 181, 3, 5
imgs = sys.argv[2:]
rows = -(-len(imgs) // COLS)
cw, ch = W / COLS, H / rows
can = Image.new('RGBA', (W, H), (17, 17, 17, 255))
for i, f in enumerate(imgs):
    im = Image.open(f).convert('RGBA')
    x = round((i % COLS) * cw + (cw - im.width) / 2); y = round((i // COLS) * ch + (ch - im.height) / 2)
    can.alpha_composite(im, (x, y))
card = Image.new('RGB', (960, 544), (17, 17, 17))
card.paste(can.resize((W * S, H * S), Image.NEAREST).convert('RGB'), (0, (544 - H * S) // 2))
card.save(sys.argv[1], lossless=True)
`, resolve(out, 'objects.webp'), ...imgs]);
console.log(`${resolve(out, 'objects.webp')}: ${imgs.length} kinds`);
