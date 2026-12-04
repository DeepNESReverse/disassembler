/**
 * The frames the ending comes on after the TAS's last row (pads let go): the floor cell `$0065` at
 * the movie's end, then each frame the lower half of the picture changes between lit (the roof),
 * dark and a little lit (the ending's text under Holly and John).
 *   node --experimental-strip-types --no-warnings src/experiments/ending-frame.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const last = run.pads.length;
run.to(last);
console.log(`movie end ${run.frame}: $0065 = ${run.m.ram[0x65]} (floor ${run.m.ram[0x65] + 29})`);
let prevNt = -1;
for (let f = last + 1; f < last + 600; f++) {
  run.to(f);
  // Count the lower half's pixels unlike the top-left one (the backdrop): the roof is all lit,
  // the screen goes dark after the blast, then the ending's text comes up there.
  const px = run.m.ppu.pixels;
  let lit = 0;
  for (let i = 120 * 256; i < 240 * 256; i++) if ((px[i] & 0xffffff) !== (px[0] & 0xffffff)) lit++;
  const nt = lit === 0 ? 0 : lit < 4000 ? 1 : 2;
  if (nt !== prevNt) console.log(`frame ${f}: ${lit} lit pixels in the lower half`);
  prevNt = nt;
}
