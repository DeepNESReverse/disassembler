/**
 * Which RAM cells follow a pad: on movie frames <from>..<to> where pad <1|2> holds right (or down)
 * alone in its direction and the camera stands, the cells that grow by 1-3 on the most of them.
 * The turtle that pad plays has its x (or y) there.
 *   node --experimental-strip-types --no-warnings src/experiments/pad-cells.ts <from> <to> [pad 1] [right|down]
 */
import { Run } from '../run.ts';

const [from, to, pad = 1] = process.argv.slice(2, 5).map(Number);
const dir = process.argv[5] === 'down' ? 0x20 : 0x80;
const other = dir === 0x80 ? 0x40 : 0x10;
const run = new Run();
run.to(from - 1);
let prev = run.m.ram.slice();
const hits = new Uint32Array(0x800);
let n = 0;
for (let f = from; f <= to; f++) {
  run.to(f);
  const r = run.m.ram;
  const p = pad === 2 ? run.pads2[f - 1] : run.pads[f - 1];
  const camSame = r[0x761] === prev[0x761] && r[0x763] === prev[0x763];
  if (p !== undefined && p & dir && !(p & other) && camSame) {
    n++;
    for (let a = 0; a < 0x800; a++) {
      const d = (r[a] - prev[a]) & 0xff;
      if (d >= 1 && d <= 3) hits[a]++;
    }
  }
  prev = r.slice();
}
const best = [...hits.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
console.log(`${n} frames with pad ${pad} ${dir === 0x80 ? 'right' : 'down'} and the camera still`);
console.log(best.map(([a, c]) => `$${a.toString(16).padStart(4, '0')} ${((100 * c) / n).toFixed(0)}%`).join('  '));
