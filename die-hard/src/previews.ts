/**
 * The pictures of xrom.dev's chapter cards (after Total Recall's), from the TAS on this NES (in step
 * with FCEUX, STATUS §3):
 *   run.mp4 and its poster run.png — the roof (movie frames FROM-FROM + 300, the TAS's last stretch
 *     before the blast), the game's own frames, lines 8-231, ×2 by nearest pixels, no sound;
 *   maps.webp — the 34th and 35th floors side by side, halved;
 *   hero.png (into the art folder given second) — John on HERO's frame, the sprite layer alone
 *     around his place ($A1-$A4 less the camera), the HUD's sprites left out.
 *   node --experimental-strip-types --no-warnings src/previews.ts <dir> [art dir]   (~/xrom/public/art/die-hard)
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { encodePng } from '../libs/nes/src/png.ts';
import { TRANSPARENT, WIDTH } from '../libs/nes/src/ppu.ts';
import { Run } from './run.ts';

const out = resolve(process.argv[2] ?? 'out/previews');
const art = process.argv[3] ? resolve(process.argv[3]) : null;
mkdirSync(out, { recursive: true });

const FROM = Number(process.env.FROM ?? 5850), TO = FROM + 300, TOP = 8, LINES = 224, S = 2;
const COVER = Number(process.env.COVER ?? 5960);
const HERO = Number(process.env.HERO ?? 4300);
const mod = (a: number, n: number) => ((a % n) + n) % n;
const run = new Run();

if (art) {
  // The hero: John's sprites, 32 × 40 around his place, the rest clear.
  mkdirSync(art, { recursive: true });
  run.to(HERO);
  const r = run.m.ram, m = run.m;
  const jx = r[0xa1] + 256 * r[0xa2], jy = r[0xa3] + 240 * r[0xa4];
  const sx = mod(jx - m.lineX[0], 256), sy = mod(jy - m.lineY[0], 240);
  const sp = m.ppu.sprites;
  const box = { x0: 256, y0: 240, x1: -1, y1: -1 };
  for (let y = Math.max(0, sy - 32); y < Math.min(240, sy + 16); y++)
    for (let x = Math.max(0, sx - 16); x < Math.min(256, sx + 24); x++)
      if (sp[y * WIDTH + x] !== TRANSPARENT) {
        box.x0 = Math.min(box.x0, x), box.y0 = Math.min(box.y0, y), box.x1 = Math.max(box.x1, x), box.y1 = Math.max(box.y1, y);
      }
  const w = box.x1 - box.x0 + 1, h = box.y1 - box.y0 + 1;
  const px = new Int32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = sp[(box.y0 + y) * WIDTH + box.x0 + x];
      px[y * w + x] = p !== TRANSPARENT ? p & 0xffffff : -1;
    }
  writeFileSync(resolve(art, 'hero.png'), encodePng(px, w, h, 1));
  console.log(`hero: John at ${sx},${sy} on frame ${HERO}, ${w} × ${h}`);
}

const run2 = new Run();
run2.to(FROM - 1);
const parts: Buffer[] = [];
for (let f = FROM; f <= TO; f++) {
  run2.to(f);
  const px = run2.m.ppu.pixels;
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
rows = [Image.open(f).convert('RGB') for f in sys.argv[2:]]
can = Image.new('RGB', (sum(r.width for r in rows) + 8 * (len(rows) - 1), max(r.height for r in rows)), (17, 17, 17))
x = 0
for r in rows: can.paste(r, (x, 0)); x += r.width + 8
can.resize((can.width // 2, can.height // 2), Image.NEAREST).save(sys.argv[1], quality=82)
`, resolve(out, 'maps.webp'), ...[5, 6].map((k) => resolve('out/levels', `floor-${k}.png`))]);
if (im.status) throw new Error(`maps.webp: ${im.stderr}`);
console.log(`out: ${out}`);
