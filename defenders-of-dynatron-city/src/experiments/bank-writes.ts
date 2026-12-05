/**
 * MMC3 bank writes ($8000 select, $8001 value) between two movie frames, with the PC, deduplicated:
 * which code maps which PRG/CHR bank (R6 = $8000 PRG slot, R7 = $A000 PRG slot).
 *   node --experimental-strip-types --no-warnings src/experiments/bank-writes.ts <from> <to> [only R, e.g. 6,7]
 */
import { Run } from '../../libs/kit/src/run.ts';

const [from, to, only] = process.argv.slice(2);
const regs = only ? new Set(only.split(',').map(Number)) : null;
const run = new Run();
run.to(Number(from));
const m = run.m;
let pc = 0, sel = 0;
const h = (n: number, w = 2) => n.toString(16).toUpperCase().padStart(w, '0');
const seen = new Map<string, number[]>();
m.hooks.exec = (p) => { pc = p; };
m.hooks.write = (a, v) => {
  if (a >= 0x8000 && a < 0xa000 && !(a & 1)) sel = v & 7;
  else if (a >= 0x8000 && a < 0xa000 && a & 1) {
    if (regs && !regs.has(sel)) return;
    const k = `R${sel}=${h(v)} by $${h(pc, 4)} (prg ${pc >= 0x8000 ? h(m.prgOffset(pc), 5) : 'ram'})`;
    if (!seen.has(k)) seen.set(k, []);
    seen.get(k)!.push(run.frame + 1);
  }
};
run.to(Number(to));
for (const [k, fs] of seen) console.log(k, `x${fs.length}`, `frames ${fs[0]}-${fs[fs.length - 1]}`);
