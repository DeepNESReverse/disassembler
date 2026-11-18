/**
 * The instructions this NES runs between two mapper / `$2000/1/5/6` writes of a frame (numbered as
 * cycle-compare.ts numbers them, from 1), with the line, the cycle and what each I/O read answered:
 * to see what FCEUX spends a different number of cycles on.
 *   node --experimental-strip-types --no-warnings src/experiments/between-writes.ts <frame> <from #> <to #>
 */
import { Run } from '../run.ts';

const [frame, from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(frame - 2);
let n = 0;
let k = -1;
let on = false;
run.m.hooks.write = (a) => {
  if (a < 0x8000 && ![0x2000, 0x2001, 0x2005, 0x2006].includes(a)) return;
  const line = run.m.nes.line;
  const kk = run.frame + (line === 240 ? 2 : 1);
  if (kk !== k) {
    k = kk;
    n = 0;
  }
  n++;
  if (k === frame && n === from) on = true;
  if (k === frame && n === to) on = false;
};
const seen = new Map<number, number>();
run.m.hooks.exec = (pc) => {
  if (!on) return;
  seen.set(pc, (seen.get(pc) ?? 0) + 1);
  if ((seen.get(pc) ?? 0) <= 3) console.log(`line ${run.m.nes.line} cycle ${run.m.cpu.cycles} $${pc.toString(16)} prg ${run.m.prgOffset(pc).toString(16)}`);
};
run.m.hooks.read = (a, v) => {
  if (on && a >= 0x2000 && a < 0x4020) console.log(`   read $${a.toString(16)} = ${v.toString(16)}`);
};
run.to(frame + 1);
console.log([...seen].sort((a, b) => a[0] - b[0]).map(([pc, c]) => `$${pc.toString(16)}×${c}`).join(' '));
