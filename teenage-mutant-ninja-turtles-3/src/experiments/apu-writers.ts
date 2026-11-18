/**
 * Who writes the sound chip ($4000-$4017 but $4014/$4016) on movie frames <from>..<to>: per
 * instruction, the registers and how many writes, with the X register (a driver's channel or slot).
 *   node --experimental-strip-types --no-warnings src/experiments/apu-writers.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from - 1);
let pc = 0;
run.m.hooks.exec = (p) => (pc = p);
const by = new Map<string, number>();
run.m.hooks.write = (a) => {
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  const k = `$${pc.toString(16)} (prg ${run.m.prgOffset(pc).toString(16)}) → $${a.toString(16)} slot $011B=${run.m.ram[0x11b].toString(16)}`;
  by.set(k, (by.get(k) ?? 0) + 1);
};
run.to(to);
for (const [k, n] of [...by].sort((p, q) => q[1] - p[1])) console.log(`${String(n).padStart(6)} ${k}`);
