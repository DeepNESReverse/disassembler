/**
 * Which instructions read a CPU address range between two movie frames, with the bank's PRG
 * offset of the instruction and of the address read:
 *   node --experimental-strip-types --no-warnings src/experiments/who-reads-range.ts <from> <to> <lo hex> <hi hex>
 */
import { runAt } from '../state-cache.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const lo = parseInt(process.argv[4], 16);
const hi = parseInt(process.argv[5], 16);
const run = runAt(from);
let pc = 0;
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const seen = new Map<string, number>();
run.m.hooks.read = (a) => {
  if (a < lo || a > hi || (a >= pc && a <= pc + 2)) return;
  const k = `$${pc.toString(16)} (prg ${run.m.prgOffset(pc).toString(16)}) reads prg ${(run.m.prgOffset(a) & ~0xf).toString(16)}`;
  seen.set(k, (seen.get(k) ?? 0) + 1);
};
run.to(to);
for (const [k, n] of [...seen].sort((a, b) => b[1] - a[1]).slice(0, Number(process.env.TOP ?? 30))) console.log(`${String(n).padStart(6)} ${k}`);
