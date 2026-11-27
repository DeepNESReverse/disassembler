/**
 * The pictures of xrom.dev's chapter cards (after Front Line's), from the TAS on this NES (in step
 * with FCEUX, STATUS §3):
 *   run.mp4 and its poster run.png — 1-1 from its start: Mario off over the first Goomba and the
 *     question blocks (movie frames FROM-FROM + 300), the game's own frames, all 240 lines, ×2 by
 *     nearest pixels, no sound;
 *   maps.webp — 1-1 (out/levels/maps/1-25.png with its objects layer) from the start, its first 2096
 *     px in two rows, 16 px apart, at 1:1.
 *   node --experimental-strip-types --no-warnings src/previews.ts <dir>   (~/xrom/public/art/super-mario-bros)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/previews');
mkdirSync(out, { recursive: true });

const FROM = Number(process.env.FROM ?? 240), TO = FROM + 300, LINES = 240, S = 2, COVER = Number(process.env.COVER ?? 420);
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

// 1-1 with its objects, the first 2096 px cut into two 1048-px rows, 16 px apart.
const im = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-i', resolve('out/levels/maps/1-25.png'), '-i', resolve('out/levels/objects/1-25.png'),
  '-filter_complex',
  '[0:v][1:v]overlay=0:0[m];[m]split[a][b];[a]crop=1048:240:0:0,pad=1048:256:0:0:0x111111[r0];[b]crop=1048:240:1048:0[r1];[r0][r1]vstack=2',
  '-c:v', 'libwebp', '-lossless', '0', '-quality', '82', resolve(out, 'maps.webp'),
]);
if (im.status) throw new Error(`ffmpeg: ${im.stderr}`);
console.log(`out: ${out}`);
