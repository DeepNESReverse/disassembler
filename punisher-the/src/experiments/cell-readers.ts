/**
 * Every instruction that reads the given RAM cells between two movie frames, with how often and
 * the PRG offset it runs from.
 *   HOLD=312:28 POLL_WIN=7 VBLANK_STRADDLE=1 node --experimental-strip-types --no-warnings src/experiments/cell-readers.ts <from> <to> <cell hex> …
 */
import { Run } from '../run.ts';

const [from, to, ...cells] = process.argv.slice(2);
const want = new Set(cells.map((c) => parseInt(c, 16)));
const run = new Run();
run.to(Number(from) - 1);
const seen = new Map<string, number>();
run.m.hooks.read = (a) => {
  if (a < 0x2000 && want.has(a & 0x7ff)) {
    const k = `$${run.m.pc.toString(16)} (prg ${run.m.prgOffset(run.m.pc).toString(16)}) reads $${(a & 0x7ff).toString(16)}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
};
run.to(Number(to));
for (const [k, n] of [...seen].sort()) console.log(`${k} ×${n}`);
