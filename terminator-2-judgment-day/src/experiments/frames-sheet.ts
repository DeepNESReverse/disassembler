/**
 * A sheet of the sprite layer round slot 0 (T-800) and round the boss ($24) at the run frames where each
 * drawer frame number is first seen (runs/boss-frames.txt) -> runs/boss-frames.png, one 64x64 cell each,
 * left to right in the order given.  §39.
 *   node --experimental-strip-types --no-warnings src/experiments/frames-sheet.ts
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../../libs/nes/src/png.ts';
import { WIDTH, TRANSPARENT } from '../../libs/nes/src/ppu.ts';
import { Run } from '../run.ts';

// [run frame, kind (-1 = slot 0)] — hero $001..$01B by first frame, then the boss's.
const hero = [1528, 1709, 1713, 1530, 1721, 1725, 1553, 1733, 2076, 2080, 1605, 1607, 1611, 1797, 1799, 1803,
  7280, 7289, 7295, 1531, 1533, 1535, 1539, 1545, 1595, 2640, 1053];
const boss = [8475, 8536, 8550, 8814, 8505, 8510, 8515, 8520, 8525, 8530];
const jobs = [...hero.map((f) => [f, -1]), ...boss.map((f) => [f, 0x24])].sort((a, b) => a[0] - b[0]);
const C = 64, cells = new Map<string, Uint32Array>();
const run = new Run();
const m = run.m;
const w = (a: number) => m.ram[a] | (m.ram[a + 1] << 8);
for (const [f, kind] of jobs) {
  run.to(f);
  let s = 0;
  if (kind >= 0) for (let k = 2; k < 0x20; k += 2) if (m.ram[0x547 + k] === kind) { s = k; break; }
  const sx = w(0x427 + s) - (w(0xc4) + 16), sy = w(0x447 + s) - w(0xc6);
  const px = new Uint32Array(C * C);
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) {
    const X = sx - 32 + x, Y = sy - 56 + y;
    const v = X >= 0 && X < 256 && Y >= 0 && Y < 240 ? m.ppu.sprites[Y * WIDTH + X] : TRANSPARENT;
    px[y * C + x] = v === TRANSPARENT ? 0x303030 : v;
  }
  cells.set(`${kind}:${f}`, px);
}
const order = [...hero.map((f) => `-1:${f}`), ...boss.map((f) => `36:${f}`)];
const cols = 10, rows = Math.ceil(order.length / cols), out = new Uint32Array(cols * C * rows * C);
order.forEach((key, i) => {
  const t = cells.get(key)!, ox = (i % cols) * C, oy = Math.floor(i / cols) * C;
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) out[(oy + y) * cols * C + ox + x] = t[y * C + x];
});
writeFileSync('runs/boss-frames.png', encodePng(out, cols * C, rows * C, 3));
console.log('runs/boss-frames.png', order.length, 'cells: hero $001..$01B, then boss', boss.join(' '));
