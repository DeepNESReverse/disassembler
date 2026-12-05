/**
 * Which instructions read given RAM cells between two movie frames (unique PCs, PRG offsets, counts, values seen).
 *   node --experimental-strip-types --no-warnings src/experiments/readers-of.ts <from> <to> <cell hex> …
 */
import { Run } from '../../libs/kit/src/run.ts';

const [from, to, ...cells] = process.argv.slice(2);
const want = new Set(cells.map((c) => parseInt(c, 16)));
const run = new Run();
run.to(Number(from));
const m = run.m;
let pc = 0;
const seen = new Map<string, { n: number; vals: Set<number> }>();
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
m.hooks.exec = (p) => { pc = p; };
m.hooks.read = (a, v) => {
  if (!want.has(a) || a === pc) return;
  const k = `$${h(a, 4)} by $${h(pc, 4)} (prg ${pc >= 0x8000 ? h(m.prgOffset(pc), 5) : 'ram'})`;
  const s = seen.get(k) ?? { n: 0, vals: new Set() };
  s.n++; s.vals.add(v); seen.set(k, s);
};
run.to(Number(to));
for (const [k, s] of [...seen].sort()) console.log(k, s.n, [...s.vals].map((v) => h(v)).join(','));
