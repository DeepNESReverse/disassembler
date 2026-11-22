/**
 * Which instructions read (or write, `W=1`) RAM cells between two movie frames, with X and Y at the
 * time: to find the loops that walk the object slots and the arrays they index.
 *   node --experimental-strip-types --no-warnings src/experiments/ram-readers.ts <from> <to> <lo hex> [hi hex]
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2, 4).map(Number);
const lo = parseInt(process.argv[4], 16);
const hi = parseInt(process.argv[5] ?? process.argv[4], 16);
const run = new Run();
run.to(from);
const m = run.m;
const cpu = m.nes.cpu as unknown as { x: number; y: number };
let pc = 0;
let off = 0;
const seen = new Map<string, number>();
m.hooks.exec = (p) => {
  pc = p;
  off = m.prgOffset(p);
};
const note = (a: number, v: number) => {
  if (a < lo || a > hi) return;
  const k = `$${pc.toString(16).toUpperCase()} (prg ${off.toString(16)}) ${process.env.W ? 'writes' : 'reads'} $${a.toString(16).padStart(4, '0')} X=${cpu.x.toString(16)} Y=${cpu.y.toString(16)}${process.env.W ? ` =${v.toString(16)}` : ''}`;
  seen.set(k, (seen.get(k) ?? 0) + 1);
};
if (process.env.W) m.hooks.write = note;
else m.hooks.read = note;
run.to(to);
for (const [k, n] of [...seen].sort()) console.log(`${k}  ×${n}`);
