/**
 * Is a Game Genie code's compare byte its bank's alone? Over the whole run, every CPU read of each
 * code's address, by the 32 KB bank in and the value the ROM gives there: a code is safe when the
 * value equal to its compare is read in one bank only (the one it means).
 *   node --experimental-strip-types --no-warnings src/experiments/gg-compare-proof.ts <code> …
 */
import { decode } from '../game-genie.ts';
import { Run } from '../run.ts';

const codes = process.argv.slice(2).map((c) => ({ c, ...decode(c) }));
const run = new Run();
const m = run.m;
const reads = new Map<string, number>();
const read = m.hooks.read;
m.hooks.read = (a, v) => {
  read?.(a, v);
  for (const k of codes) {
    if (k.address !== a) continue;
    const key = `${k.c} bank ${m.bankAt(0x8000) >> 2} value $${v.toString(16).padStart(2, '0')}${v === k.compare ? ' = compare' : ''}`;
    reads.set(key, (reads.get(key) ?? 0) + 1);
  }
};
run.to(run.pads.length - 1);
for (const [key, n] of [...reads].sort()) console.log(`${key}: ${n} reads`);
for (const k of codes) if (![...reads.keys()].some((key) => key.startsWith(k.c))) console.log(`${k.c}: never read in the run`);
