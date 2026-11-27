// Who writes the sound chip between two movie frames (STATUS §12): each instruction storing to
// $4000-$4013/$4015/$4017, with the registers and how often, and the JSR it was reached from.
//   node --experimental-strip-types --no-warnings src/experiments/apu-writers.ts 300 2000
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from);
const m = run.m;
let pc = 0;
m.hooks.exec = (p) => (pc = p);
const by = new Map<number, Map<number, number>>();
m.hooks.write = (a) => {
  if (a < 0x4000 || a > 0x4017 || a === 0x4014 || a === 0x4016) return;
  const regs = by.get(pc) ?? new Map();
  regs.set(a, (regs.get(a) ?? 0) + 1);
  by.set(pc, regs);
};
run.to(to);
for (const [p, regs] of [...by].sort((x, y) => x[0] - y[0])) {
  console.log(`$${p.toString(16)}: ${[...regs].map(([a, n]) => `$${a.toString(16)}×${n}`).join(' ')}`);
}
