/**
 * The MMC3's registers (R0-R7 and the bank mode) at the run's frames given: which PRG banks are at
 * $8000/$A000 and which CHR banks are in the pattern tables there.
 *   node --experimental-strip-types --no-warnings src/experiments/banks-at.ts <frame …>
 */
import { Run } from '../run.ts';

const run = new Run();
for (const f of process.argv.slice(2).map(Number).sort((a, b) => a - b)) {
  run.to(f);
  const mp = run.m.nes.mapper as unknown as { regs: number[]; select: number };
  const r = mp.regs.map((v) => v.toString(16).padStart(2, '0')).join(' ');
  console.log(`${f}: $53=${run.m.ram[0x53].toString(16)} $63a=${run.m.ram[0x63a].toString(16)} regs ${r} select ${mp.select.toString(16)}`);
}
