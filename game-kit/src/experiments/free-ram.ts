/**
 * The console's RAM no CPU access of the run touches (read or write), as runs of free cells — room
 * for a cheat's routine or a hack's own cell.
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/free-ram.ts [to] [--from F] [--min 4]
 *
 *   to       the last movie frame watched (the movie's end)
 *   --from   watch from this frame on (0; FROM= as before — the game clears the RAM at power-on, so a
 *            frame past that, the new game's start, leaves the clear out)
 *   --min    the shortest run of free cells printed (4)
 * Every frame from `--from` to `to` is played (a read hook is on): the whole run takes minutes.
 * From ducktales-2 (the copy most games have; its end frame 18 589 is now the movie's end).
 */
import { Run } from '../run.ts';
import { opt, positional } from './args.ts';

const run = new Run();
const m = run.m;
const end = Number(positional()[0] ?? run.pads.length - 1);
const start = Number(opt('from') ?? process.env.FROM ?? 0);
const min = Number(opt('min') ?? 4);
run.to(start);
const used = new Uint8Array(0x800);
m.hooks.read = (a) => {
  if (a < 0x2000) used[a & 0x7ff] = 1;
};
m.hooks.write = (a) => {
  if (a < 0x2000) used[a & 0x7ff] = 1;
};
run.to(end);
let free = 0;
for (let a = 0; a < 0x800; ) {
  if (used[a]) {
    a++;
    continue;
  }
  let b = a;
  while (b < 0x800 && !used[b]) b++;
  if (b - a >= min) console.log(`$${a.toString(16).padStart(4, '0')}-$${(b - 1).toString(16).padStart(4, '0')}: ${b - a}`);
  free += b - a;
  a = b;
}
console.log(`${free} cells untouched in frames ${start + 1}-${end}`);
