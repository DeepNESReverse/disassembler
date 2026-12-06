/**
 * The background palette each level's field is drawn with, against level.ts (the `$A6C8` record's 16
 * colours): 60 and 600 frames after the field starts. Index 0 of each group is the backdrop ($3F00).
 *   node --experimental-strip-types --no-warnings src/experiments/scene-start.ts [n …]
 */
import { intoLevel } from '../visit.ts';
import { sceneMap } from '../level.ts';
import { positional } from '../../libs/kit/src/experiments/args.ts';

const ns = positional().map(Number);
const h = (v: number) => v.toString(16).toUpperCase().padStart(2, '0');
for (const n of ns.length ? ns : [1, 2, 3, 4, 5, 6]) {
  const map = sceneMap(n);
  const run = intoLevel(n);
  const m = run.m;
  let f = 470;
  while (m.ram[0x501] !== n) run.to(++f);
  for (const d of [60, 600]) {
    run.to(f + d);
    const ppu = m.ppu as unknown as { palette: Uint8Array };
    const pal = [...ppu.palette.subarray(0, 16)].map((c, i) => (i % 4 ? c : ppu.palette[0]) & 0x3f);
    const want = map.palette.map((c, i) => (i % 4 ? c : map.palette[0]));
    const same = pal.every((c, i) => c === want[i]);
    console.log(`level ${n} field+${d}: PPU ${pal.map(h).join(' ')} ${same ? '= the record' : `≠ the record ${want.map(h).join(' ')}`}`);
  }
}
