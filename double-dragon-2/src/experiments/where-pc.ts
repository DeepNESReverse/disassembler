/**
 * Which PRG bank is mapped when the run executes a CPU address, at a movie frame:
 *   node --experimental-strip-types --no-warnings src/experiments/where-pc.ts <frame> <pc hex>
 */
import { Run } from '../run.ts';

const f = Number(process.argv[2]);
const pc = parseInt(process.argv[3], 16);
const run = new Run();
run.to(f - 1);
const seen = new Map<number, number>();
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  if (p === pc) seen.set(run.m.prgOffset(p), (seen.get(run.m.prgOffset(p)) ?? 0) + 1);
};
run.to(f);
for (const [o, n] of seen) console.log(`$${pc.toString(16)} = PRG $${o.toString(16)} (${n}x)`);
