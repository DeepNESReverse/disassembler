/**
 * The pictures of xrom.dev's chapter cards for the game: the run's (run.mp4 and its poster run.png —
 * the TAS on the flood channel's ride, the game's own frames, ×2 by nearest pixels, no sound) and
 * the maps' (maps.webp — a stretch of the steel mill, out/levels/0.png).
 *   node --experimental-strip-types --no-warnings src/previews.ts <dir>   (e.g. ~/xrom/public/art/terminator-2-judgment-day)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/previews');
mkdirSync(out, { recursive: true });

// The run: 5 s of the ride, lines 24-215 (the field under the status bar).
const FROM = 9700, TO = 10000, TOP = 24, LINES = 192, S = 2;
const run = new Run();
run.to(FROM - 1);
const parts: Buffer[] = [];
for (let f = FROM; f <= TO; f++) {
  run.to(f);
  const px = run.m.ppu.pixels.subarray(0, WIDTH * 240);
  const W = 256 * S, H = LINES * S, b = Buffer.alloc(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = px[(TOP + ((y / S) | 0)) * 256 + ((x / S) | 0)], o = (y * W + x) * 3;
    b[o] = (p >> 16) & 0xff, b[o + 1] = (p >> 8) & 0xff, b[o + 2] = p & 0xff;
  }
  parts.push(b);
  if (f === FROM + 60) writeFileSync(resolve(out, 'run.png'), encodePng(px.subarray(TOP * 256, (TOP + LINES) * 256), 256, LINES, 1));
}
const ff = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${256 * S}x${LINES * S}`, '-r', '60', '-i', '-',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, 'run.mp4'),
], { input: Buffer.concat(parts), maxBuffer: 1 << 30 });
if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);

// The maps: a stretch of the steel mill, 1024 × 512 of it at half size.
const im = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-i', resolve('out/levels/0.png'),
  '-vf', 'crop=1024:512:256:640,scale=512:256:flags=neighbor', '-c:v', 'libwebp', '-lossless', '0', '-quality', '82', resolve(out, 'maps.webp'),
]);
if (im.status) throw new Error(`ffmpeg: ${im.stderr}`);
console.log(`out: ${out}`);
