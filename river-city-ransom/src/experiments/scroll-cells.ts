/**
 * The field's horizontal scroll per frame (the PPU's own, line 100) against every RAM cell: the cells
 * whose value is the scroll's low byte on most frames in play are the camera's.
 *   node --experimental-strip-types --no-warnings src/experiments/scroll-cells.ts [from] [to] [step]
 */
import { Run } from '../run.ts';

const [from = 400, to = 18800, step = 7] = process.argv.slice(2).map(Number);
const run = new Run();
const hits = new Uint32Array(0x800);
let n = 0;
const xs: string[] = [];
for (let f = from; f <= to; f += step) {
  run.to(f);
  if (!(run.m.lineMask[100] & 0x08)) continue;
  const x = run.m.lineX[100];
  n++;
  if (xs.length < 40) xs.push(`${f}:${x}`);
  for (let a = 0; a < 0x800; a++) if (run.m.ram[a] === (x & 255)) hits[a]++;
}
console.log(xs.join(' '));
const best = [...hits.keys()].sort((a, b) => hits[b] - hits[a]).slice(0, 10);
for (const a of best) console.log(`$${a.toString(16).padStart(4, '0')} ${hits[a]} of ${n}`);
