/**
 * The pictures of xrom.dev's chapter cards and the game's cover (after Terminator 2's), all from
 * dragonxyk's run on this NES (in step with FCEUX, STATUS §3):
 *   run.mp4 and its poster run.png (the cover's frame) — the run on level 1's street, the game's own frames, lines 48-227 (the message line and the field),
 *     ×2 by nearest pixels, no sound;
 *   maps.webp — three stretches of level 2's factory (out/levels/l2a0.png) one over another, at half size;
 *   node --experimental-strip-types --no-warnings src/previews.ts <dir>   (~/xrom/public/art/robocop-3)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/previews');
mkdirSync(out, { recursive: true });

const FROM = Number(process.env.FROM ?? 1100), TO = FROM + 300, TOP = 48, LINES = 180, S = 2, COVER = Number(process.env.COVER ?? 1200);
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
  if (f === COVER) writeFileSync(resolve(out, 'run.png'), encodePng(px.subarray(TOP * 256, (TOP + LINES) * 256), 256, LINES, 1));
}
const ff = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', `${256 * S}x${LINES * S}`, '-r', '60', '-i', '-',
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '26', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', resolve(out, 'run.mp4'),
], { input: Buffer.concat(parts), maxBuffer: 1 << 30 });
if (ff.status) throw new Error(`ffmpeg: ${ff.stderr}`);

// Three 1 024-px stretches of the factory, 4 px apart: 1 024 × 512, halved.
const at = (process.env.MAPS ?? '0,1408,2816').split(',').map(Number);
const im = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error', '-i', resolve('out/levels/l2a0.png'),
  '-filter_complex',
  `${at.map((x, i) => `[0]crop=1024:168:${x}:0,pad=1024:${i < 2 ? 172 : 168}:0:0:0x111111[s${i}]`).join(';')};[s0][s1][s2]vstack=3,scale=512:256:flags=neighbor`,
  '-c:v', 'libwebp', '-lossless', '0', '-quality', '82', resolve(out, 'maps.webp'),
]);
if (im.status) throw new Error(`ffmpeg: ${im.stderr}`);
console.log(`out: ${out}`);
