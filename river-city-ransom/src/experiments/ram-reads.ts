/**
 * Who reads (and writes) RAM cells between two movie frames: the instruction, its PRG offset and the
 * value, counted.
 *   node --experimental-strip-types --no-warnings src/experiments/ram-reads.ts <from> <to> <lo hex> [hi hex] [w]
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const lo = parseInt(process.argv[4], 16);
const hi = parseInt(process.argv[5] ?? process.argv[4], 16);
const writes = process.argv[6] === 'w';
const run = new Run();
run.to(from - 1);
let pc = 0;
const seen = new Map<string, number>();
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const note = (kind: string) => (a: number, v: number) => {
  if (a < lo || a > hi) return;
  const k = `${kind} $${h(a, 4)} by $${h(pc, 4)} (prg ${h(run.m.prgOffset(pc), 5)}) = ${h(v)}`;
  seen.set(k, (seen.get(k) ?? 0) + 1);
};
run.m.hooks.read = note('read');
if (writes) run.m.hooks.write = note('write');
run.to(to);
for (const [k, n] of seen) console.log(`${k} ×${n}`);
