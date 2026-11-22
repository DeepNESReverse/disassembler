/**
 * What the PPU shows around a part change: per frame, rendering on line 100, the background palette's
 * first row, how many nametable cells changed this frame,
 * and the cells `$67 $30 $9B`.
 *   node --experimental-strip-types --no-warnings src/experiments/transition.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
for (let f = from; f <= to; f++) {
  const before = run.m.ppu.snapshot().nametables.slice(0, 0x400);
  run.to(f);
  const after = run.m.ppu.snapshot().nametables;
  let changed = 0;
  for (let i = 0; i < 0x3c0; i++) if (before[i] !== after[i]) changed++;
  const pal = [...run.m.ppu.palette.slice(0, 4)].map((v) => v.toString(16).padStart(2, '0')).join(' ');
  const r = run.m.ram;
  console.log(`${f}: render ${run.m.lineMask[100] & 8 ? 'on ' : 'off'} pal ${pal} nt cells changed ${changed} $67 ${r[0x67]} $30 ${r[0x30].toString(16)} $9b ${r[0x9b]} x ${r[0x2d] * 256 + r[0xfc]}`);
}
