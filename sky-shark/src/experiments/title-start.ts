/**
 * The earliest frame after power-on a one-frame Start press leaves the title: power on, hold nothing
 * for `s` frames, press Start on frame s+1 only, play 90 more frames and look at the logo's lines
 * (8-90): pixels unlike the backdrop there = still the title, a few (the rest of a blanked screen) = "PLAYER 1 GET READY".
 *
 *   node --experimental-strip-types --no-warnings src/experiments/title-start.ts [from 0] [to 200] [step 1]
 *
 * Prints each tried s with the logo's lit pixel count, and the first s that starts the game.
 */
import { BUTTON, Machine } from '../../libs/kit/src/machine.ts';
import { romFile } from '../rom.ts';
import { game } from '../../libs/kit/src/game.ts';

const [from = 0, to = 200, step = 1] = process.argv.slice(2).map(Number);
const lit = (m: Machine) => {
  let n = 0;
  for (let y = 8; y < 90; y++) for (let x = 0; x < 256; x++) {
    if (m.ppu.indices[y * 256 + x] !== m.ppu.indices[0]) n++;
  }
  return n;
};
let first = -1;
for (let s = from; s <= to; s += step) {
  const m = new Machine(romFile(), game().machine);
  m.frames(s);
  m.frame(BUTTON.start);
  m.frames(90);
  const n = lit(m);
  console.log(`start on frame ${s + 1}: logo pixels ${n}`);
  if (n < 1000 && first < 0) first = s + 1;
  if (first >= 0) break;
}
console.log(`first frame a Start press leaves the title: ${first}`);
