/**
 * The pictures of xrom.dev's chapter cards (after Double Dragon's):
 *   maps.webp — world 5's docks and world 1's street (out/levels/area-09.png, area-02.png), the left
 *     960 px of each, one above the other;
 *   objects.webp — the hero, the enemies and the things he picks up, once each, as the table has them
 *     (out/levels/kinds.json, objects-table.ts), seven to a row on the site's dark, ×2 sharp.
 *   node --experimental-strip-types --no-warnings src/previews.ts <dir>   (~/xrom/public/art/menace-beach)
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const out = resolve(process.argv[2] ?? 'out/previews');
mkdirSync(out, { recursive: true });

execFileSync('python3', ['-c', `
import sys
from PIL import Image
a = Image.open(sys.argv[2]).convert('RGB').crop((0, 0, 960, 192))
b = Image.open(sys.argv[3]).convert('RGB').crop((0, 0, 960, 192))
can = Image.new('RGB', (960, 392), (17, 17, 17))
can.paste(a, (0, 0)); can.paste(b, (0, 200))
can.save(sys.argv[1], quality=82)
`, resolve(out, 'maps.webp'), resolve('out/levels/area-09.png'), resolve('out/levels/area-02.png')]);

const PICK = ['00', '03', '15', '1f', '35', '36', '3b', '2f', '17', '19', '2a', '30', '34', '14', '2c', '02', '37', '0d', '13', '12', '16'].map((k) => `kinds/${k}.png`);
const kinds = JSON.parse(readFileSync('out/levels/kinds.json', 'utf8')).objects as { img: string | null }[];
const missing = PICK.filter((p) => !kinds.some((k) => k.img === p));
if (missing.length) throw new Error(`not in kinds.json: ${missing.join(' ')}`);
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
`, resolve(out, 'objects.webp'), ...PICK.map((p) => resolve('out/levels', p))]);
console.log(`out: ${out}`);
