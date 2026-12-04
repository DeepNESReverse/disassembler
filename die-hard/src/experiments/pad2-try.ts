/**
 * The TAS presses pad 2's A on rows 1054-1055 (BizHawk's log has it). Does the game read pad 2?
 * The run is played twice to the movie's end, with pad 2 as the movie has it and with pad 2 let go,
 * and the RAM compared every frame.
 *   node --experimental-strip-types --no-warnings src/experiments/pad2-try.ts
 */
import { Run } from '../run.ts';

const a = new Run();
const b = new Run();
b.pads2.fill(0);
let first = -1;
let differ = 0;
for (let f = 0; f <= a.pads.length; f++) {
  a.to(f);
  b.to(f);
  let d = 0;
  for (let i = 0; i < 0x800; i++) if ((i < 0x100 || i >= 0x200) && a.m.ram[i] !== b.m.ram[i]) d++;
  if (d) {
    differ++;
    if (first < 0) first = f;
  }
}
console.log(`pad 2 let go: ${differ} frames differ, first ${first}`);
