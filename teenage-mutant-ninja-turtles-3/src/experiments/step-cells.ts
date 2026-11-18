/**
 * Which RAM cells step by a given amount a frame (mod 256) on movie frames <from>..<to>: the cells
 * that change by <step> on the most frames. Area 8's walls run by 2 px a frame on the treadmill
 * (src/experiments/treadmill.ts): the cell that drives them steps the same way.
 *   node --experimental-strip-types --no-warnings src/experiments/step-cells.ts <from> <to> [step 2]
 */
import { Run } from '../run.ts';

const [from, to, step = 2] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
let prev = run.m.ram.slice();
const hits = new Uint32Array(0x800);
let n = 0;
for (let f = from; f <= to; f++) {
  run.to(f);
  n++;
  for (let a = 0; a < 0x800; a++) if (((run.m.ram[a] - prev[a]) & 0xff) === (step & 0xff)) hits[a]++;
  prev = run.m.ram.slice();
}
console.log(
  [...hits.entries()]
    .sort((p, q) => q[1] - p[1])
    .slice(0, 12)
    .map(([a, c]) => `$${a.toString(16).padStart(4, '0')} ${((100 * c) / n).toFixed(0)}%`)
    .join('  '),
);
