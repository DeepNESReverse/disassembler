/**
 * Per level (visit.ts's intoLevel: briefing n poked, the hero walked right and kept alive), from the
 * field's first frame for <frames> frames: the values written to the mapper (Color Dreams, mapper 11:
 * bits 0-1 the 32 KB PRG bank, bits 4-7 the 8 KB CHR bank) and on how many frames, the camera's
 * range (`$03E2`×256 + `$03FC`), the hero's x/y range, and how often the background palette changes.
 *   level-banks.ts [levels 1,2,3,4,5,6] [frames 2500]
 */
import { positional } from '../../libs/kit/src/experiments/args.ts';
import { camera, intoLevel } from '../visit.ts';

const pos = positional();
const levels = (pos[0] ?? '1,2,3,4,5,6').split(',').map(Number);
const frames = Number(pos[1] ?? 2500);
for (const n of levels) {
  const run = intoLevel(n);
  const m = run.m;
  run.to(480); // every level's field starts on movie frame 480 (visit.ts)
  const banks = new Map<number, number>();
  let wrote = new Set<number>();
  m.hooks.write = (a, v) => { if (a >= 0x8000) wrote.add(v); };
  let [cMin, cMax, xMin, xMax, yMin, yMax, pal] = [1e9, -1, 255, 0, 255, 0, 0];
  let last = '';
  for (let f = 481; f <= 480 + frames; f++) {
    run.to(f);
    for (const v of wrote) banks.set(v, (banks.get(v) ?? 0) + 1);
    wrote = new Set();
    const c = camera(m.ram);
    [cMin, cMax] = [Math.min(cMin, c), Math.max(cMax, c)];
    [xMin, xMax, yMin, yMax] = [Math.min(xMin, m.ram[0xb5]), Math.max(xMax, m.ram[0xb5]), Math.min(yMin, m.ram[0xb6]), Math.max(yMax, m.ram[0xb6])];
    const p = m.ppu.palette.subarray(0, 16).join(',');
    if (p !== last) pal++;
    last = p;
  }
  const b = [...banks].map(([v, k]) => `$${v.toString(16)} (PRG ${v & 3}, CHR ${v >> 4}) ×${k}`).join(', ');
  console.log(`level ${n}: mapper ${b || 'no writes'}; camera ${cMin}-${cMax}; hero x $${xMin.toString(16)}-$${xMax.toString(16)} y $${yMin.toString(16)}-$${yMax.toString(16)}; bg palette changes ${pal}`);
}
