/**
 * Disassemble PRG bytes: node --experimental-strip-types --no-warnings src/dis.ts <prg offset hex>:<cpu address hex>:<count hex> …
 */
import { disassemble } from '@xromdev/cpu6502';
import { romFile } from './rom.ts';

// PRG 128 KB after the 16-byte header (MMC1: eight 16 KB banks, the last fixed at $C000).
const prg = romFile().subarray(16, 16 + 0x20000);

for (const r of process.argv.slice(2)) {
  const [off, cpu, n] = r.split(':').map((x) => parseInt(x, 16));
  console.log(`-- prg ${off.toString(16)} at $${cpu.toString(16)}`);
  console.log(disassemble(prg.subarray(off, off + n), cpu).join('\n'));
}
