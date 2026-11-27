/**
 * The pictures of xrom.dev's chapter cards (after Mighty Final Fight's), from the TAS on this NES (in
 * step with FCEUX, STATUS §3):
 *   run.mp4 and its poster run.png — the river: the soldier over the bridge among the shell holes
 *     (movie frames FROM-FROM + 300), the game's own frames, all 240 lines, ×2 by nearest pixels, no
 *     sound;
 *   maps.webp — the field (out/levels/field.png) in four strips side by side, each running up, from
 *     the woods road on the left to the fort on the right, halved.
 *   node --experimental-strip-types --no-warnings src/previews.ts <dir>   (~/xrom/public/art/front-line)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/previews');
mkdirSync(out, { recursive: true });

const FROM = Number(process.env.FROM ?? 6950), TO = FROM + 300, LINES = 240, S = 2, COVER = Number(process.env.COVER ?? 7200);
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

// The field (512 × 3840) cut into four 960-px strips laid left to right from the bottom, 16 px apart, halved.
const strips = [3, 2, 1, 0].map((k, i) => `[0:v]crop=512:960:0:${k * 960}[s${i}]`).join(';');
const im = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-i', resolve('out/levels/field.png'),
  '-filter_complex',
  `${strips};[s0]pad=528:960:0:0:0x111111[p0];[s1]pad=528:960:0:0:0x111111[p1];[s2]pad=528:960:0:0:0x111111[p2];[p0][p1][p2][s3]hstack=4,scale=1048:480:flags=neighbor`,
  '-c:v', 'libwebp', '-lossless', '0', '-quality', '82', resolve(out, 'maps.webp'),
]);
if (im.status) throw new Error(`ffmpeg: ${im.stderr}`);
console.log(`out: ${out}`);
