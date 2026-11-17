/**
 * Where the run comes into a stretch of code from outside it (STATUS §12): every instruction in
 * [lo, hi] whose previous instruction lay outside the stretch, by how often — before a stretch is
 * rewritten by Game Genie codes, its only ways in must be the ones the rewrite keeps.
 *   node --experimental-strip-types --no-warnings src/experiments/entries.ts <lo hex> <hi hex> [from] [to]
 */
import { Run } from '../run.ts';

const [lo, hi] = process.argv.slice(2, 4).map((h) => parseInt(h, 16));
const from = Number(process.argv[4] ?? 790);
const run = new Run();
const to = Number(process.argv[5] ?? run.pads.length - 1);
run.to(from);
let prev = 0;
const seen = new Map<string, number>();
const exec = run.m.hooks.exec;
run.m.hooks.exec = (p) => {
  exec?.(p);
  if (p >= lo && p <= hi && !(prev >= lo && prev <= hi)) {
    const k = `$${p.toString(16)} from $${prev.toString(16)}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  prev = p;
};
run.to(to);
for (const [k, n] of [...seen].sort()) console.log(`${k}: ${n}×`);
