/**
 * Disassemble the cartridge's PRG as it sits in an 8 KB bank: `<bank> <cpu hex>:<count hex>` …
 * (bank n at the CPU window holding cpu, PRG n × $2000).
 *   node --experimental-strip-types --no-warnings src/experiments/dis-prg.ts 9 AD40:100
 */
import { disassemble } from '@xromdev/cpu6502';
import { prg } from '../level.ts';

const [bank, ...ranges] = process.argv.slice(2);
for (const r of ranges) {
  const [a, n] = r.split(':').map((x) => parseInt(x, 16));
  const o = Number(bank) * 0x2000 + (a & 0x1fff);
  console.log(`-- $${a.toString(16)} (prg ${o.toString(16)})`);
  console.log(disassemble(prg.subarray(o, o + n), a).join('\n'));
}
