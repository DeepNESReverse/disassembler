/**
 * The pictures of xrom.dev's chapter cards (after Tiny Toon Adventures'), from the TAS on this NES (in
 * step with FCEUX, STATUS §3):
 *   run.mp4 and its poster run.png — stage 1 (movie frames FROM-FROM + 300), the game's own frames,
 *     lines 32-239 (the field, under the status bar), ×2 by nearest pixels, no sound;
 *   maps.webp — stage 1's first 1024 px above stage 4's top floors (its first 1024 × 400), halved;
 *   objects.webp — the objects table's kinds and item boxes once each (out/levels/kinds.json), seven to
 *     a row on the site's dark, ×2 sharp.
 *   node --experimental-strip-types --no-warnings src/previews.ts <dir>   (~/xrom/public/art/predator)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/previews');
mkdirSync(out, { recursive: true });

const FROM = Number(process.env.FROM ?? 600), TO = FROM + 300, TOP = 32, LINES = 208, S = 2, COVER = Number(process.env.COVER ?? 760);
const run = new Run();
run.to(FROM - 1);
const parts: Buffer[] = [];
for (let f = FROM; f <= TO; f++) {
  run.to(f);
  const px = run.m.ppu.pixels.subarray(0, WIDTH * 240);
  const W = 256 * S, H = LINES * S, b = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = px[(TOP + ((y / S) | 0)) * 256 + ((x / S) | 0)], o = (y * W + x) * 3;
      (b[o] = (p >> 16) & 0xff), (b[o + 1] = (p >> 8) & 0xff), (b[o + 2] = p & 0xff);
    }
  parts.push(b);
  if (f === COVER) writeFileSync(resolve(out, 'run.png'), encodePng(px.subarray(TOP * 256, (TOP + LINES) * 256), 256, LINES, 1));
}
const ff = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${256 * S}x${LINES * S}`, '-r', '60', '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, 'run.mp4')], { input: Buffer.concat(parts), maxBuffer: 1 << 30 });
if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);

// Stage 1 (one 2048 × 208 floor) above stage 4's top floors (512 wide: its first 400 lines, twice
// side by side would repeat, so only 512 px wide, put at the left), on the site's dark.
const im = spawnSync('python3', ['-c', `
import sys
from PIL import Image
a = Image.open(sys.argv[2]).convert('RGB').crop((0, 0, 1024, 208))
b = Image.open(sys.argv[3]).convert('RGB').crop((0, 0, 512, 400))
c = Image.open(sys.argv[4]).convert('RGB').crop((0, 0, 512, 400))
can = Image.new('RGB', (1024, 616), (17, 17, 17))
can.paste(a, (0, 0)); can.paste(b, (0, 216)); can.paste(c, (512, 216))
can.resize((512, 308), Image.NEAREST).save(sys.argv[1], quality=82)
`, resolve(out, 'maps.webp'), resolve('out/levels/stage-00.png'), resolve('out/levels/stage-03.png'), resolve('out/levels/stage-17.png')]);
if (im.status) throw new Error(`maps.webp: ${im.stderr}`);

// The objects card: every kind pictured, objects then item boxes, seven to a row.
const kinds = JSON.parse(readFileSync('out/levels/kinds.json', 'utf8')).kinds as { id: string; picture: string | null }[];
const pics = kinds.filter((k) => k.picture).sort((a, b) => (a.id[0] === b.id[0] ? a.id.localeCompare(b.id) : a.id[0] === 'o' ? -1 : 1)).map((k) => resolve('out/levels', k.picture!));
const ob = spawnSync('python3', ['-c', `
import sys
from PIL import Image
out, files = sys.argv[1], sys.argv[2:]
cell, cols = 80, 7
rows = (len(files) + cols - 1) // cols
can = Image.new('RGB', (cols * cell, rows * cell), (17, 17, 17))
for i, f in enumerate(files):
    im = Image.open(f).convert('RGBA')
    im = im.resize((im.width * 2, im.height * 2), Image.NEAREST)
    x = (i % cols) * cell + (cell - im.width) // 2
    y = (i // cols) * cell + (cell - im.height) // 2
    can.paste(im, (x, y), im)
can.save(out, quality=88)
`, resolve(out, 'objects.webp'), ...pics]);
if (ob.status) throw new Error(`objects.webp: ${ob.stderr}`);
console.log(`out: ${out}`);
