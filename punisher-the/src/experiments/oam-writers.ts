/**
 * The sprite page and who fills it: the value written to `$4014` and, over a few frames, the
 * instructions writing that page's tile bytes (+1).
 *   MOVIE=… GENIE=… node --experimental-strip-types --no-warnings src/experiments/oam-writers.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = Run.at(from);
const m = run.m;
let page = -1;
const by = new Map<string, number>();
m.hooks.write = (a, v) => {
  if (a === 0x4014) page = v;
  else if (page >= 0 && a >> 8 === page && (a & 3) === 1) {
    const k = `$${m.pc.toString(16)} (prg ${m.prgOffset(m.pc).toString(16)})`;
    by.set(k, (by.get(k) ?? 0) + 1);
  }
};
run.to(to);
console.log(`sprite page $${page.toString(16)}00`);
for (const [k, n] of [...by].sort((p, q) => q[1] - p[1])) console.log(`${String(n).padStart(6)} ${k}`);
