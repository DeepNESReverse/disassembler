/**
 * Who reads RAM cells between two movie frames: per instruction (with its PRG offset), the cells it
 * read and how often (STATUS §9).
 *   node --experimental-strip-types --no-warnings src/experiments/ram-readers.ts <from> <to> <cell hex> …
 */
import { Run } from '../run.ts';

const [from, to, ...cells] = process.argv.slice(2);
const want = new Set(cells.map((c) => parseInt(c, 16)));
const run = new Run();
const m = run.m;
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
let pc = 0;
m.hooks.exec = (p) => {
  pc = p;
};
const by = new Map<string, number>();
run.to(Number(from));
m.hooks.read = (a) => {
  if (!want.has(a)) return;
  const k = `$${h(pc)} (prg ${h(m.prgOffset(pc), 5)}) reads $${h(a)}`;
  by.set(k, (by.get(k) ?? 0) + 1);
};
run.to(Number(to));
for (const [k, n] of [...by].sort((p, q) => q[1] - p[1])) console.log(`${n}\t${k}`);
