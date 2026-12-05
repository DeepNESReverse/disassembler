/**
 * A contact sheet of TAS frames (half size, 6 per row) with $80 $7F $13 $14 $15 $16 printed to stdout.
 *   node --experimental-strip-types --no-warnings src/experiments/sheet.ts <out.png> <frame> …
 */
import { writeFileSync } from 'node:fs';
import { Run } from '../../libs/kit/src/run.ts';
import { encodePng } from '../../libs/nes/src/png.ts';

const [out, ...fs] = process.argv.slice(2);
const frames = fs.map(Number).sort((a, b) => a - b);
const cols = Math.min(6, frames.length), rows = Math.ceil(frames.length / cols);
const W = 128, H = 120;
const img = new Uint32Array(cols * W * rows * H);
const run = new Run();
const h = (n: number) => n.toString(16).padStart(2, '0');
frames.forEach((f, i) => {
  run.to(f);
  const r = run.m.ram;
  console.log(f, `80=${h(r[0x80])} 7f=${h(r[0x7f])} 13..16=${[0x13, 0x14, 0x15, 0x16].map((a) => h(r[a])).join(' ')}`);
  const px = run.m.ppu.pixels;
  const ox = (i % cols) * W, oy = Math.floor(i / cols) * H;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) img[(oy + y) * cols * W + ox + x] = px[y * 2 * 256 + x * 2];
});
writeFileSync(out, encodePng(img, cols * W, rows * H, 1));
