/**
 * Each part's header palette (level.ts, bytes 28-43) against the background palette the PPU holds on a
 * frame of play inside the part (render.ts `LOOK`).
 *   node --experimental-strip-types --no-warnings src/experiments/part-palettes.ts
 */
import { Run } from '../run.ts';
import { partOf } from '../level.ts';
import { LOOK } from '../render.ts';

const hex = (a: ArrayLike<number>) => [...Array.from(a)].map((v) => v.toString(16).padStart(2, '0')).join(' ');
const run = new Run();
for (let n = 0; n < LOOK.length; n++) {
  run.to(LOOK[n]);
  const ppu = run.m.ppu.palette.slice(0, 16);
  const mine = partOf(n).palette;
  const same = mine.every((v, i) => i % 4 === 0 || v === ppu[i]);
  console.log(`part ${n} frame ${LOOK[n]} ($67 ${run.m.ram[0x67]}): ${same ? 'same' : 'differs'}\n  header ${hex(mine)}\n  ppu    ${hex(ppu)}`);
}
