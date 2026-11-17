/**
 * The code that runs on a frame and not on the frames before it: every instruction (with its PRG
 * offset) executed in movie frames `at`-`to` that never ran in `from`-`at` (STATUS §9: what taking an
 * item does).
 *   node --experimental-strip-types --no-warnings src/experiments/new-code.ts <from> <at> [to]
 */
import { Run } from '../run.ts';

const [from, at, to = at] = process.argv.slice(2).map(Number);
const run = new Run();
const m = run.m;
const h = (n: number, w = 4) => n.toString(16).toUpperCase().padStart(w, '0');
run.to(from);
const seen = new Set<number>();
let collect = true;
const fresh = new Map<number, number>();
m.hooks.exec = (p) => {
  const k = m.prgOffset(p) * 0x10000 + p;
  if (collect) seen.add(k);
  else if (!seen.has(k) && !fresh.has(k)) fresh.set(k, run.frame);
};
run.to(at - 1);
collect = false;
run.to(to);
const list = [...fresh].sort((a, b) => (a[0] % 0x10000) - (b[0] % 0x10000));
let last = -10;
let start = 0;
const runs: string[] = [];
for (const [k] of list) {
  const p = k % 0x10000;
  if (p - last > 3) {
    if (last >= 0) runs.push(`$${h(start)}-$${h(last)} (prg ${h(Math.floor(k / 0x10000), 5)})`);
    start = p;
  }
  last = p;
}
if (last >= 0) runs.push(`$${h(start)}-$${h(last)}`);
console.log(`${fresh.size} new instructions in ${at}-${to}: ${runs.join(' ')}`);
