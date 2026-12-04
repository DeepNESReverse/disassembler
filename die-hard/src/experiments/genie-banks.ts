/**
 * Genie codes decoded, and for each the PRG banks whose byte at its address is the compare value
 * (a 6-letter code: every bank that can be there), with the instructions around it.
 *   node --experimental-strip-types --no-warnings src/experiments/genie-banks.ts CODE …
 */
import { disassemble } from '@xromdev/cpu6502';
import { decode } from '../game-genie.ts';
import { romFile } from '../rom.ts';

const prg = romFile().subarray(16, 16 + 0x20000);
for (const code of process.argv.slice(2)) {
  const c = decode(code);
  const banks: string[] = [];
  for (let b = 0; b < 8; b++) {
    // MMC1 16 KB mode: $8000-$BFFF any bank, $C000-$FFFF the last (bank 7).
    if (c.address >= 0xc000 && b !== 7) continue;
    const off = b * 0x4000 + (c.address & 0x3fff);
    if (c.compare !== undefined && prg[off] !== c.compare) continue;
    const ins = disassemble(prg.subarray(off - 4, off + 6), c.address - 4);
    banks.push(`bank ${b} prg ${off.toString(16)}: ${ins.slice(0, 5).join(' | ')}`);
  }
  const cmp = c.compare === undefined ? '' : ` if ${c.compare.toString(16).padStart(2, '0')}`;
  console.log(`${code}: $${c.address.toString(16)} = ${c.value.toString(16).padStart(2, '0')}${cmp}\n  ${banks.join('\n  ') || '(no bank)'}`);
}
