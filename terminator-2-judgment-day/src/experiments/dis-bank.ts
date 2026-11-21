// dis-bank.ts <8K bank> <cpu addr hex>:<len hex> … — disassemble PRG straight from the ROM, the 8 KB bank
// mapped at the given address (MMC3), whatever the frame has mapped. Bank 4's drawer is not mapped on most frames.
import { disassemble } from '@xromdev/cpu6502';
import { romFile } from '../rom.ts';

const [bank, ...ranges] = process.argv.slice(2);
const rom = romFile();
const prg = rom.subarray(16);
for (const r of ranges) {
  const [a, n] = r.split(':').map((x) => parseInt(x, 16));
  const off = Number(bank) * 0x2000 + (a & 0x1fff);
  console.log(`-- bank ${bank} ${a.toString(16)} (prg ${off.toString(16)})`);
  console.log(disassemble(prg.subarray(off, off + n), a).join('\n'));
}
