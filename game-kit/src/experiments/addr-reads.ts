/**
 * Every CPU read of the cartridge addresses given over the run, by the 8 KB bank at the address
 * then and the value read: does a Game Genie code's address ever come up in another bank with the
 * same byte (so a 6-letter code would hit it there too, and an 8-letter one needs its compare)?
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/addr-reads.ts <address hex> … [--from F] [--to T]
 *
 *   address …    CPU addresses $8000-$FFFF (hex)
 *   --from/--to  the stretch of the run watched (power-on to the movie's end; a read hook is on, so
 *                every frame is played: the whole run takes minutes)
 * From ducktales-2 (the copy most games have); the read is watched through the machine's read hook
 * instead of a wrapped `nes.read`, so the state cache does not skip frames.
 */
import { Run } from '../run.ts';
import { hexList, need, opt, positional } from './args.ts';

const want = new Set(hexList(positional().join(',')));
need(want.size, 'addr-reads.ts <address hex> … [--from F] [--to T]');
const run = new Run();
const from = Number(opt('from') ?? 0);
const to = Number(opt('to') ?? run.pads.length - 1);
if (from > 0) run.to(from);
const seen = new Map<string, number>();
run.m.hooks.read = (a, v) => {
  if (!want.has(a)) return;
  const k = `$${a.toString(16)} bank ${run.m.bankAt(a)} value ${v.toString(16).padStart(2, '0')}`;
  seen.set(k, (seen.get(k) ?? 0) + 1);
};
run.to(to);
for (const [k, c] of [...seen].sort()) console.log(`${k}: ${c} reads`);
console.log(`frames ${from + 1}-${to}`);
