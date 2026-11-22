/**
 * The pictures of xrom.dev's chapter cards (after TMNT's), from the TAS on this NES (in step
 * with FCEUX, STATUS §3):
 *   run.mp4 and its poster run.png — Buster in round 1's first part (movie frames FROM-FROM + 300),
 *     the game's own frames, lines 0-191 (the field), ×2 by nearest pixels, no sound;
 *   maps.webp — round 1's first part (out/levels/m01.png) above its cave (m03.png), cut to 1024 wide.
 *   node --experimental-strip-types --no-warnings src/previews.ts <dir>   (~/xrom/public/art/tiny-toon-adventures)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { runNear } from './state-cache.ts';

const out = resolve(process.argv[2] ?? 'out/previews');
mkdirSync(out, { recursive: true });

const FROM = Number(process.env.FROM ?? 880), TO = FROM + 300, TOP = 0, LINES = 192, S = 2, COVER = Number(process.env.COVER ?? 1000);
const run = runNear(FROM - 1);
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
const ff = spawnSync(
  'ffmpeg',
  [
    '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${256 * S}x${LINES * S}`, '-r', '60', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, 'run.mp4'),
  ],
  { input: Buffer.concat(parts), maxBuffer: 1 << 30 },
);
if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);

// Round 1: its first part's first 1024 px (192 high) above its cave's (432 high, from x 1024): 1024 × 624,
// halved to 512 × 312.
const im = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-i', resolve('out/levels/m01.png'), '-i', resolve('out/levels/m03.png'),
  '-filter_complex', '[0]crop=1024:192:0:0[a];[1]crop=1024:432:1024:0[b];[a][b]vstack=2,scale=512:312:flags=neighbor',
  '-c:v', 'libwebp', '-lossless', '0', '-quality', '82', resolve(out, 'maps.webp'),
]);
if (im.status) throw new Error(`ffmpeg: ${im.stderr}`);
console.log(`out: ${out}`);
