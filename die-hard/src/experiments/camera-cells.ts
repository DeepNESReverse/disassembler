/**
 * Where is the camera? On every frame of the run in play (floor index 1-7), the scroll the PPU drew
 * line 120 with (machine.ts lineX: the nametable plane's x, 0-511; lineY less line 120: the top
 * line's y) against every RAM cell: the cells that hold its low byte and its y in the screen (0-239)
 * on the most frames.
 *   node --experimental-strip-types --no-warnings src/experiments/camera-cells.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const okX = new Array(0x800).fill(0);
const okY = new Array(0x800).fill(0);
let n = 0;
for (let f = 220; f < run.pads.length; f++) {
  run.to(f);
  const r = run.m.ram;
  if (r[0x497] < 1 || r[0x497] > 7 || (run.m.lineMask[120] & 0x08) === 0) continue;
  const x = run.m.lineX[120] & 0xff;
  const y = (((run.m.lineY[120] - 120) % 240) + 240) % 240;
  n++;
  for (let a = 0; a < 0x800; a++) {
    if (r[a] === x) okX[a]++;
    if (r[a] === y) okY[a]++;
  }
}
const best = (ok: number[]) =>
  ok.map((k, a) => [a, k]).sort((p, q) => q[1] - p[1]).slice(0, 6).map(([a, k]) => `$${a.toString(16)} ${((100 * k) / n).toFixed(1)}%`);
console.log(`frames ${n}\nscroll x lo: ${best(okX).join(', ')}\nscroll y: ${best(okY).join(', ')}`);
