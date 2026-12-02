/**
 * The pictures of xrom.dev's chapter cards (after Front Line's), from our run on this NES:
 *   run.mp4 and its poster run.png — level 1: the robot on a ledge firing at the enemies, then on
 *     past the gate (movie frames FROM-FROM + 300), the game's own frames, all 240 lines, ×2 by
 *     nearest pixels, no sound;
 *   maps.webp — maps 1-3 of the strip (out/levels/all.png, src/strip.ts) one above the other,
 *     halved.
 *   node --experimental-strip-types --no-warnings src/previews.ts <dir>   (~/xrom/public/art/thexder)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';
import { MAP_W, mapLeft } from './strip.ts';

const out = resolve(process.argv[2] ?? 'out/previews');
mkdirSync(out, { recursive: true });

const FROM = Number(process.env.FROM ?? 1380), TO = FROM + 300, LINES = 240, S = 2, COVER = Number(process.env.COVER ?? 1500);
const run = new Run();
run.to(FROM - 1);
const parts: Buffer[] = [];
for (let f = FROM; f <= TO; f++) {
  run.to(f);
  const px = run.m.ppu.pixels.subarray(0, WIDTH * 240);
  const W = 256 * S, H = LINES * S, b = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const p = px[((y / S) | 0) * 256 + ((x / S) | 0)], o = (y * W + x) * 3;
      (b[o] = (p >> 16) & 0xff), (b[o + 1] = (p >> 8) & 0xff), (b[o + 2] = p & 0xff);
    }
  parts.push(b);
  if (f === COVER) writeFileSync(resolve(out, 'run.png'), encodePng(px, 256, LINES, 1));
}
const ff = spawnSync(
  'ffmpeg',
  [
    '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${256 * S}x${LINES * S}`, '-r', '60', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, 'run.mp4'),
  ],
  { input: Buffer.concat(parts), maxBuffer: 1 << 30 },
);
if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);

// Maps 1-3 cut from the strip, one above the other 16 px apart, halved: 1024 × 728.
const rows = [1, 2, 3].map((n, i) => `[0:v]crop=${MAP_W}:480:${mapLeft(n)}:0[m${i}]`).join(';');
const im = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-i', resolve('out/levels/all.png'),
  '-filter_complex',
  `${rows};[m0]pad=${MAP_W}:496:0:0:0x111111[p0];[m1]pad=${MAP_W}:496:0:0:0x111111[p1];[p0][p1][m2]vstack=3,scale=1024:728:flags=neighbor`,
  '-c:v', 'libwebp', '-lossless', '0', '-quality', '82', resolve(out, 'maps.webp'),
]);
if (im.status) throw new Error(`ffmpeg: ${im.stderr}`);
console.log(`out: ${out}`);
