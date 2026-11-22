/**
 * Which instructions write the sprite page `$0200-$02FF` (sent by `$C494`) between two run frames,
 * with how many writes and the X they were made with.
 *   node --experimental-strip-types --no-warnings src/experiments/oam-writers.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const run = new Run();
run.to(from);
const m = run.m;
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  exec?.(p);
  pc = p;
};
const by = new Map<number, { n: number; x: Set<number>; prg: number }>();
const write = m.hooks.write;
m.hooks.write = (a, v) => {
  write?.(a, v);
  if (a < 0x200 || a > 0x2ff) return;
  let e = by.get(pc);
  if (!e) by.set(pc, (e = { n: 0, x: new Set(), prg: m.prgOffset(pc) }));
  e.n++;
  e.x.add(m.cpu.x);
};
run.to(to);
for (const [p, e] of [...by].sort((a, b) => a[0] - b[0]))
  console.log(`$${p.toString(16)} (prg ${e.prg.toString(16)}) ×${e.n} x ${[...e.x].slice(0, 16).map((x) => x.toString(16)).join(',')}`);
