/**
 * Who writes the palette buffer `$0100-$011F` (the NMI sends it to PPU `$3F00-$3F1F` every frame,
 * `$D97E-$D98D`) over a stretch of a stage's visit: each instruction, the frames, the cells and the
 * camera — to put down the colour check's mismatches (check.ts) to their writer (STATUS §5).
 *
 *   node --experimental-strip-types --no-warnings src/experiments/palette-writers.ts <stage> <from> <to> [--drain]
 */
import { intoStage } from '../visit.ts';
import { positional } from '../../libs/kit/src/experiments/args.ts';

const [n, from, to] = positional().map(Number);
const run = intoStage(n, { drain: process.argv.includes('--drain') });
const m = run.m;
const h = (v: number, w = 2) => v.toString(16).toUpperCase().padStart(w, '0');
run.to(from);
let pc = 0;
const exec = m.hooks.exec;
m.hooks.exec = (p) => {
  pc = p;
  exec?.(p);
};
const by = new Map<string, { n: number; first: number; last: number; cells: Set<number>; cams: Set<number> }>();
m.hooks.write = (a) => {
  if (a < 0x100 || a > 0x11f) return;
  const k = `$${h(pc, 4)} (PRG ${h(m.prgOffset(pc), 5)})`;
  const e = by.get(k) ?? { n: 0, first: run.frame, last: 0, cells: new Set<number>(), cams: new Set<number>() };
  e.n++;
  e.last = run.frame;
  e.cells.add(a);
  e.cams.add((m.ram[0x28] << 8) | m.ram[0x27]);
  by.set(k, e);
};
for (let f = from + 1; f <= to; f++) run.to(f);
for (const [k, e] of by) {
  const cells = [...e.cells].sort((a, b) => a - b);
  const cams = [...e.cams].sort((a, b) => a - b);
  console.log(`${k}: ${e.n} writes, frames ${e.first}-${e.last}, $${h(cells[0], 4)}-$${h(cells[cells.length - 1], 4)}, camera $${h(cams[0], 4)}-$${h(cams[cams.length - 1], 4)}`);
}
