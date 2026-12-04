/**
 * Which RAM cells change seldom over the TAS played on this NES (a level, area or lives cell is
 * among them): every cell's changes counted frame by frame and its values listed.
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/rare-cells.ts [max changes, 40] [--min 3] [--from F] [--to T]
 *
 *   max     a cell that changes more often than this is left out (40)
 *   --min   … and one that changes fewer times than this (3)
 *   --from  the movie frame to start counting at (0; the run gets there from the state cache)
 *   --to    the last movie frame (the movie's end)
 * The stack page `$0100-$01FF` and the cells below `$10` are left out.
 * capture-rare-cells.ts is the same over the FCEUX capture. From mighty-final-fight (the copy most
 * games have, unchanged).
 */
import { Run } from '../run.ts';
import { hex, opt, positional } from './args.ts';

const max = Number(positional()[0] ?? 40);
const min = Number(opt('min') ?? 3);
const run = new Run();
const from = Number(opt('from') ?? 0);
const end = Number(opt('to') ?? run.pads.length - 1);
if (from > 0) run.to(from);
const prev = run.m.ram.slice();
const changes: { f: number; v: number }[][] = Array.from({ length: 0x800 }, () => []);
for (let f = run.frame + 1; f <= end; f++) {
  run.to(f);
  for (let a = 0; a < 0x800; a++) {
    if (run.m.ram[a] !== prev[a]) {
      if (changes[a].length <= max) changes[a].push({ f, v: run.m.ram[a] });
      prev[a] = run.m.ram[a];
    }
  }
}
for (let a = 0x10; a < 0x800; a++) {
  const c = changes[a];
  if (c.length >= min && c.length <= max && !(a >= 0x100 && a < 0x200))
    console.log(`$${hex(a, 4)} ${String(c.length).padStart(2)}: ${c.map((x) => `${x.f}=${hex(x.v)}`).join(' ')}`);
}
console.log(`played ${from} to ${end}`);
