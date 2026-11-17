/**
 * Where the objects' places are kept: cell pairs (lo = c, hi = c + d, d 1-48) whose 16-bit value
 * lies near the camera (x: -48…303 from `$06D1:$06D0`; y: -48…287 from `$06CF:$06CE`) on most frames
 * it is not 0, and takes many values — grouped by d, since slot arrays share their distance.
 *   node --experimental-strip-types --no-warnings src/experiments/object-arrays.ts <from> <to> [x|y]
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const axis = process.argv[4] ?? 'x';
const run = new Run();
run.to(from);
const rams: Uint8Array[] = [];
for (let f = from + 1; f <= to; f++) {
  run.to(f);
  rams.push(run.m.ram.slice());
}
const cam = (r: Uint8Array) => (axis === 'x' ? (r[0x6d1] << 8) | r[0x6d0] : (r[0x6cf] << 8) | r[0x6ce]);
const span = axis === 'x' ? 304 : 288;
const byD = new Map<number, string[]>();
for (let lo = 0x10; lo < 0x800; lo++) {
  if (lo >= 0x100 && lo < 0x400) continue;
  for (let d = 1; d <= 48 && lo + d < 0x800; d++) {
    const hi = lo + d;
    let set = 0;
    let near = 0;
    const vals = new Set<number>();
    for (const r of rams) {
      const v = (r[hi] << 8) | r[lo];
      if (!v) continue;
      set++;
      const k = v - cam(r);
      if (k >= -48 && k < span) near++;
      vals.add(v);
    }
    if (set > rams.length / 10 && near >= set * 0.9 && vals.size >= 20) {
      if (!byD.has(d)) byD.set(d, []);
      byD.get(d)!.push(`$${lo.toString(16)}(${vals.size})`);
    }
  }
}
for (const [d, l] of [...byD].sort((p, q) => q[1].length - p[1].length).slice(0, 10)) console.log(`d ${d}: ${l.length}: ${l.join(' ')}`);
