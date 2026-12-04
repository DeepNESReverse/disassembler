/**
 * The pictures of xrom.dev's chapter cards (after Predator's), from the TAS on this NES (in step with
 * FCEUX, STATUS §3):
 *   run.mp4 and its poster run.png — the street (movie frames FROM-FROM + 300), the game's own frames,
 *     lines 39-238 (the field, under the status bar), ×2 by nearest pixels, no sound;
 *   maps.webp — the street, the subway and the reactor, each its first 1024 px, one under the other,
 *     halved;
 *   sprites.png (into the art folder given second) — frame 700's sprite layer alone, for src/art.py's
 *     hero.
 *   node --experimental-strip-types --no-warnings src/previews.ts <dir> [art dir]   (~/xrom/public/art/total-recall)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { HEIGHT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/previews');
const art = process.argv[3] ? resolve(process.argv[3]) : null;
mkdirSync(out, { recursive: true });

const FROM = Number(process.env.FROM ?? 700), TO = FROM + 300, TOP = 39, LINES = 200, S = 2, COVER = Number(process.env.COVER ?? 880);
const HERO = 700;
const run = new Run();
run.to(FROM - 1);
const parts: Buffer[] = [];
for (let f = FROM; f <= TO; f++) {
  run.to(f);
  const px = run.m.ppu.pixels.subarray(0, WIDTH * 240);
  if (f === HERO && art) {
    mkdirSync(art, { recursive: true });
    writeFileSync(resolve(art, 'sprites.png'), encodePng(run.m.ppu.sprites, WIDTH, HEIGHT, 1));
  }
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

const im = spawnSync('python3', ['-c', `
import sys
from PIL import Image
rows = [Image.open(f).convert('RGB').crop((0, 0, 1024, 208)) for f in sys.argv[2:]]
can = Image.new('RGB', (1024, 208 * len(rows) + 8 * (len(rows) - 1)), (17, 17, 17))
for i, r in enumerate(rows): can.paste(r, (0, i * 216))
can.resize((512, can.height // 2), Image.NEAREST).save(sys.argv[1], quality=82)
`, resolve(out, 'maps.webp'), ...['a1', 'a7', 'a14'].map((a) => resolve('out/levels', `${a}.png`))]);
if (im.status) throw new Error(`maps.webp: ${im.stderr}`);
console.log(`out: ${out}`);
