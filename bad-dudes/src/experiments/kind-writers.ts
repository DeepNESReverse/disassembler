/**
 * Who writes the object slots' kinds (`$0327` + 21 × slot, slots 0-8, STATUS §8) over the run:
 * per instruction, the values written (bit 7 is "on") and the frames; with -v every write.
 *   node --experimental-strip-types --no-warnings src/experiments/kind-writers.ts [from] [to] [-v]
 */
import { Run } from '../run.ts';

const [from = 280, to = 48400] = process.argv.slice(2).filter((a) => a !== '-v').map(Number);
const verbose = process.argv.includes('-v');
const run = new Run();
const m = run.m;
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
let pc = 0;
m.hooks.exec = (p) => {
  pc = p;
};
const kinds = new Set(Array.from({ length: 9 }, (_, k) => 0x327 + 21 * k));
const by = new Map<string, { n: number; values: Map<number, number>; first: number }>();
run.to(from);
m.hooks.write = (a, v) => {
  if (!kinds.has(a) || m.ram[a] === v) return;
  const k = `$${h(pc, 4)} (prg ${h(m.prgOffset(pc), 5)})`;
  if (!by.has(k)) by.set(k, { n: 0, values: new Map(), first: run.frame });
  const g = by.get(k)!;
  g.n++;
  g.values.set(v, (g.values.get(v) ?? 0) + 1);
  if (verbose) console.log(`${run.frame} ${k} slot ${(a - 0x327) / 21} ${h(m.ram[a])} → ${h(v)} lvl ${m.ram[0x2c0]}`);
};
run.to(to);
for (const [k, g] of [...by].sort((p, q) => q[1].n - p[1].n)) {
  console.log(`${g.n}\t${k} from frame ${g.first}: ${[...g.values].sort((p, q) => p[0] - q[0]).map(([v, n]) => `${h(v)}×${n}`).join(' ')}`);
}
