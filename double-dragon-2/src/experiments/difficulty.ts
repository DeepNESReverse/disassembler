/**
 * Which cell holds the difficulty the title menu picks: the movie's own presses (Start, one Select on
 * frame 274, Start on 275) against the same with no Select, and with a second Select on frame 270;
 * the RAM after frame 296 compared cell by cell.
 *   node --experimental-strip-types --no-warnings src/experiments/difficulty.ts
 */
import { Run } from '../run.ts';

function ramWith(edit: (pads: number[]) => void, at = 296) {
  const run = new Run();
  edit(run.pads);
  run.to(at);
  return run.m.ram.slice();
}
const SELECT = 4; // this NES's bit for Select (A 1, B 2, Select 4, Start 8)
const theirs = ramWith(() => {});
const none = ramWith((p) => (p[273] = 0));
const two = ramWith((p) => {
  p[269] = SELECT;
});
const hex = (v: number, n = 2) => v.toString(16).padStart(n, '0');
for (let a = 0x10; a < 0x800; a++) {
  if (a >= 0x100 && a < 0x200) continue;
  if (theirs[a] !== none[a] || theirs[a] !== two[a])
    console.log(`$${hex(a, 4)}: no Select ${hex(none[a])}, the movie's one ${hex(theirs[a])}, two ${hex(two[a])}`);
}
