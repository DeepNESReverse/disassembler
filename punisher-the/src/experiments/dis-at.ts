/**
 * Disassemble CPU addresses as they are mapped on a movie frame of the run (the MMC3's banks then):
 *   node --experimental-strip-types --no-warnings src/experiments/dis-at.ts <frame> <cpu hex>:<count hex> …
 */
import { disassemble } from '@xromdev/cpu6502';
import { Run } from '../run.ts';

const [frame, ...ranges] = process.argv.slice(2);
const run = new Run();
run.to(Number(frame));
for (const r of ranges) {
  const [a, n] = r.split(':').map((x) => parseInt(x, 16));
  const bytes = Uint8Array.from({ length: n }, (_, i) => run.m.peek(a + i));
  console.log(`-- $${a.toString(16)} (prg ${run.m.prgOffset(a).toString(16)})`);
  console.log(disassemble(bytes, a).join('\n'));
}
