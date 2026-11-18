/**
 * Which instructions read RAM cells between two run frames (PC, its PRG offset, how many reads).
 *   node --experimental-strip-types --no-warnings src/experiments/ram-readers.ts <from> <to> <cell hex> …
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const cells = new Set(process.argv.slice(4).map((c) => parseInt(c, 16)));
const run = new Run();
run.to(from);
const m = run.m;
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const by = new Map<string, number>();
const read = m.hooks.read;
m.hooks.read = (a, v) => {
  read?.(a, v);
  if (!cells.has(a)) return;
  const k = `$${a.toString(16)} by $${pc.toString(16)} (prg ${m.prgOffset(pc).toString(16)})`;
  by.set(k, (by.get(k) ?? 0) + 1);
};
run.to(to);
for (const [k, n] of [...by].sort()) console.log(`${k} ×${n}`);
