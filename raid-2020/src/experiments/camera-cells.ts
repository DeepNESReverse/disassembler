/**
 * The camera's coarse byte: level 1 walked by visit.ts's walker from movie frame 490 to <to>. The
 * fine scroll is $03FC (walk.ts: equal to the field's x scroll on every frame it moves); its wraps are
 * counted, and the cells that equal the page count (plus a constant) on ≥ 99% of frames are printed,
 * with the picture's own x (`m.lineX`, 0-511, the nametable plane) against camera mod 512.
 *   camera-cells.ts [to 1700]
 */
import { positional } from '../../libs/kit/src/experiments/args.ts';
import { intoLevel } from '../visit.ts';

const to = Number(positional()[0] ?? 1700);
const run = intoLevel(1);
const m = run.m;
run.to(489);
let last = m.ram[0x3fc];
let page = 0;
let n = 0;
let planeOk = 0;
const hits = Array.from({ length: 0x800 }, () => new Map<number, number>());
for (let f = 490; f <= to; f++) {
  run.to(f);
  const x = m.ram[0x3fc];
  if (x < last && last - x > 128) page++;
  else if (x > last && x - last > 128) page--;
  last = x;
  n++;
  const cam = page * 256 + x;
  if (m.lineX[100] === cam % 512) planeOk++;
  for (let c = 0; c < 0x800; c++) {
    const k = (m.ram[c] - page) & 0xff;
    hits[c].set(k, (hits[c].get(k) ?? 0) + 1);
  }
}
const out: string[] = [];
hits.forEach((mp, c) => mp.forEach((cnt, k) => { if (cnt >= n * 0.99 && page > 0) out.push(`$${c.toString(16).padStart(4, '0')} = page + ${k}`); }));
console.log(`pages crossed ${page}, camera ${page * 256 + last} px; picture x = camera mod 512 on ${planeOk}/${n} frames`);
console.log(out.slice(0, 20).join('\n'));
