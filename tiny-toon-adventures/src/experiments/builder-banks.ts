/**
 * Which PRG banks are at $8000/$A000 while the column builder (`$EE6F`/`$EE72`, fixed bank) reads the
 * layout and the quarter tables, per stage part of the run (STATUS §4).
 *   node --experimental-strip-types --no-warnings src/experiments/builder-banks.ts
 */
import { Run } from '../run.ts';

const run = new Run();
const seen = new Map<string, number>();
run.m.hooks.exec = (pc) => {
  if (pc !== 0xee6f && pc !== 0xef48 && pc !== 0xea67) return;
  const mp = run.m.nes.mapper as unknown as { regs: number[] };
  const k = `${pc === 0xea67 ? "header " : ""}$53=${run.m.ram[0x53].toString(16).padStart(2, '0')} map=${run.m.ram[0x64c].toString(16).padStart(2, '0')} banks ${mp.regs[6] & 15},${mp.regs[7] & 15}`;
  if (!seen.has(k)) seen.set(k, run.frame);
};
run.to(39778);
for (const [k, f] of seen) console.log(`${f}: ${k}`);
