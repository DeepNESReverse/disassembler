/**
 * Who writes the MMC1's registers between two movie frames: per instruction (PRG offset), the
 * register ($8000 control, $A000 CHR 0, $C000 CHR 1, $E000 PRG) and the bits written, with the
 * value that landed in the register after the fifth write.
 *   node --experimental-strip-types --no-warnings src/experiments/mapper-writers.ts <from> <to>
 */
import { Run } from '../run.ts';

const [from, to] = process.argv.slice(2).map(Number);
const run = new Run();
run.to(from);
const seen = new Map<string, number>();
const mp = run.m.nes.mapper as unknown as { chr0: number; chr1: number; prgBank: number; ctrl: number };
let before = '';
const state = () => `ctrl ${mp.ctrl.toString(16)} chr0 ${mp.chr0.toString(16)} chr1 ${mp.chr1.toString(16)} prg ${mp.prgBank.toString(16)}`;
const prevW = run.m.hooks.write;
run.m.hooks.write = (a, v) => {
  prevW?.(a, v);
  if (a >= 0x8000) before = state();
};
const prevS = run.m.hooks.step;
run.m.hooks.step = (pc) => {
  prevS?.(pc, 0);
  if (before && state() !== before) {
    const k = `frame ${run.frame} pc ${run.m.prgOffset(pc).toString(16)}: ${before} -> ${state()}`;
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  before = '';
};
run.to(to);
for (const [k, n] of seen) console.log(k, n > 1 ? `×${n}` : '');
