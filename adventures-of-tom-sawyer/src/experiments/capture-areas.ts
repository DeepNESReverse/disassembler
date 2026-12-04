/**
 * Which RAM cells look like the stage counter in the FCEUX capture: cells that change rarely over the
 * whole run, mostly going up, with a few values. Given cells, the frames each one changes on.
 *   node --experimental-strip-types --no-warnings src/experiments/capture-areas.ts [cell hex …]
 */
import { readCapture } from '../capture.ts';

const want = process.argv.slice(2).map((h) => parseInt(h, 16));
const changes = new Map<number, [number, number][]>();
let prev: Uint8Array | null = null;
let last = 0;
for (const c of readCapture(process.env.CAPTURE)) {
  if (prev)
    for (let a = 0; a < 0x800; a++)
      if (c.ram[a] !== prev[a]) {
        let l = changes.get(a);
        if (!l) changes.set(a, (l = []));
        l.push([c.frame, c.ram[a]]);
      }
  prev = c.ram.slice();
  last = c.frame;
}
const hex = (a: number) => `$${a.toString(16).padStart(4, '0').toUpperCase()}`;
if (want.length) {
  for (const a of want)
    console.log(hex(a), (changes.get(a) ?? []).map(([f, v]) => `${f}:${v.toString(16)}`).join(' '));
} else {
  const rows = [...changes]
    .filter(([a, l]) => a >= 0x10 && (a < 0x100 || a >= 0x200) && l.length >= 4 && l.length <= 80)
    .map(([a, l]) => ({
      a,
      n: l.length,
      ups: l.filter(([, v], i) => i === 0 || v > l[i - 1][1]).length,
      vals: new Set(l.map(([, v]) => v)).size,
    }))
    .filter((r) => r.ups >= r.n * 0.6 && r.vals >= 4)
    .sort((x, y) => y.vals - x.vals);
  console.log('last frame', last);
  for (const r of rows.slice(0, 30))
    console.log(`${hex(r.a)} changes ${r.n} up ${r.ups} values ${r.vals}`);
}
