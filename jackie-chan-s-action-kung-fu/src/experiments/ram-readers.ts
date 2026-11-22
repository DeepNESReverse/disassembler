/**
 * Who reads (or, with WRITES=1, writes) given RAM cells between two movie frames: grouped by the
 * instruction (CPU address and PRG offset), with the values seen.
 *   node --experimental-strip-types --no-warnings src/experiments/ram-readers.ts <from> <to> <cell hex>[,…]
 */
import { runNear } from '../state-cache.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const cells = new Set(process.argv[4].split(',').map((h) => parseInt(h, 16)));
const writes = !!process.env.WRITES;
const run = runNear(from);
run.to(from);
const m = run.m;
let pc = 0;
const by = new Map<string, { n: number; values: Set<number>; frames: Set<number> }>();
m.hooks.exec = (p) => (pc = p);
const note = (a: number, v: number) => {
  if (!cells.has(a)) return;
  const k = `$${a.toString(16)} by $${pc.toString(16).toUpperCase()} (PRG ${pc >= 0x8000 ? m.prgOffset(pc).toString(16) : '-'})`;
  const e = by.get(k) ?? { n: 0, values: new Set(), frames: new Set() };
  e.n++;
  e.values.add(v);
  e.frames.add(run.frame + 1);
  by.set(k, e);
};
if (writes) m.hooks.write = note;
else m.hooks.read = note;
run.to(to);
for (const [k, e] of by) {
  const fr = [...e.frames];
  console.log(`${k}: ${e.n}×, values ${[...e.values].map((v) => v.toString(16)).join(' ')}, frames ${fr[0]}-${fr[fr.length - 1]} (${fr.length})`);
}
