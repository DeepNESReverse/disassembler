/**
 * Disassemble PRG bytes of the game's cartridge (read in place):
 *   node --experimental-strip-types --no-warnings libs/kit/src/dis.ts <prg offset hex>:<cpu address hex>:<count hex> …
 * The offset is into the PRG (past the 16-byte header and any trainer), whatever its size.
 */
import { disassemble } from '@xromdev/cpu6502';
import { romFile } from './rom.ts';

const rom = romFile();
const start = 16 + (rom[6] & 4 ? 512 : 0);
const prg = rom.subarray(start, start + rom[4] * 0x4000);

for (const r of process.argv.slice(2)) {
  const [off, cpu, n] = r.split(':').map((x) => parseInt(x, 16));
  console.log(`-- prg ${off.toString(16)} at $${cpu.toString(16)}`);
  console.log(disassemble(prg.subarray(off, off + n), cpu).join('\n'));
}
