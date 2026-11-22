/**
 * Who writes the sound chip between two frames of the run: every `$4000-$4013`/`$4015` write grouped
 * by the instruction (PRG offset), with the registers it writes and how often (STATUS §7).
 *   node --experimental-strip-types --no-warnings src/experiments/apu-writers.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const run = new Run();
run.to(from - 1);
const m = run.m;
let pc = 0;
m.hooks.exec = (p) => {
  pc = p;
};
const by = new Map<string, Map<number, number>>();
m.hooks.write = (a) => {
  if (a < 0x4000 || a > 0x4015 || a === 0x4014) return;
  const k = `$${pc.toString(16).toUpperCase()} (prg ${m.prgOffset(pc).toString(16)})`;
  if (!by.has(k)) by.set(k, new Map());
  by.get(k)!.set(a, (by.get(k)!.get(a) ?? 0) + 1);
};
run.to(to);
for (const [k, regs] of [...by].sort((a, b) => [...b[1].values()].reduce((x, y) => x + y) - [...a[1].values()].reduce((x, y) => x + y)))
  console.log(`${k}: ${[...regs].sort((a, b) => a[0] - b[0]).map(([r, n]) => `${r.toString(16)}×${n}`).join(' ')}`);
