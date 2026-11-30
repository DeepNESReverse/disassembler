/**
 * The cells that say which world the run is in: constant over a window of each world and different
 * from world to world — world 1's street (1300-1700), world 2's sewer (2300-2700) and dark rooms
 * (3000-3400), world 3's street (4800-5200).
 *   node --experimental-strip-types --no-warnings src/experiments/world-cells.ts
 */
import { Run } from '../run.ts';

const windows = [
  [1300, 1700],
  [2300, 2700],
  [3000, 3400],
  [4800, 5200],
];
const run = new Run();
const vals: (number | null)[][] = windows.map(() => new Array(0x800).fill(null));
windows.forEach(([a, b], w) => {
  run.to(a);
  const first = run.m.ram.slice();
  const stable = new Array(0x800).fill(true);
  while (run.frame < b) {
    run.to(run.frame + 1);
    for (let c = 0; c < 0x800; c++) if (run.m.ram[c] !== first[c]) stable[c] = false;
  }
  for (let c = 0; c < 0x800; c++) vals[w][c] = stable[c] ? first[c] : null;
});
for (let c = 0; c < 0x800; c++) {
  const v = vals.map((x) => x[c]);
  if (v.every((x) => x !== null) && v[0] !== v[1] && v[1] !== v[3] && v[0] !== v[3]) {
    console.log(`$${c.toString(16).padStart(4, '0')} ${v.map((x) => x!.toString(16)).join(' ')}`);
  }
}
