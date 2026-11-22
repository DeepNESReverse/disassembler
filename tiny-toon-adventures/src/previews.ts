/**
 * The pictures of xrom.dev's chapter cards (after Chip 'n Dale's), from the TAS on this NES (in step
 * with FCEUX, STATUS §3):
 *   run.mp4 and its poster run.png — the turtle in area 1's first sewer (movie frames FROM-FROM + 300),
 *     the game's own frames, lines 4-195 (the field), ×2 by nearest pixels, no sound;
 *   maps.webp — area 1's overhead map beside its first sewer (out/levels/top-1.png, in-1-1.png).
 *   node --experimental-strip-types --no-warnings src/previews.ts <dir>   (~/xrom/public/art/teenage-mutant-ninja-turtles)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { runNear } from './state-cache.ts';

const out = resolve(process.argv[2] ?? 'out/previews');
mkdirSync(out, { recursive: true });

const FROM = Number(process.env.FROM ?? 880), TO = FROM + 300, TOP = 4, LINES = 192, S = 2, COVER = Number(process.env.COVER ?? 1000);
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

// Area 1: its overhead map (512 × 512) beside its first sewer's left two screens (512 × 192, ×2 high
// cut to 384): 1024 × 512, halved to 512 × 256.
const im = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-i', resolve('out/levels/top-1.png'), '-i', resolve('out/levels/in-1-1.png'),
  '-filter_complex', '[1]crop=512:192:0:0,scale=512:384:flags=neighbor,pad=512:512:0:64:black[b];[0][b]hstack=2,scale=512:256:flags=neighbor',
  '-c:v', 'libwebp', '-lossless', '0', '-quality', '82', resolve(out, 'maps.webp'),
]);
if (im.status) throw new Error(`ffmpeg: ${im.stderr}`);
console.log(`out: ${out}`);
