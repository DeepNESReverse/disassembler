/**
 * The game's texts in the PRG. On screen the letters are tiles $0A-$23 (A-Z, the briefing's nametable,
 * briefing-text.ts), but the cartridge keeps its texts in ASCII (upper case) and converts them as it
 * types: prints every run of printable ASCII at least <min> long that is mostly letters, with its PRG
 * offset and the byte that ends it.
 *   texts.ts [min 10] [--grep WORD]
 */
import { romFile } from '../../libs/kit/src/rom.ts';
import { opt, positional } from '../../libs/kit/src/experiments/args.ts';

const min = Number(positional()[0] ?? 10);
const grep = opt('grep');
const prg = romFile().subarray(16, 16 + 0x10000);
const ch = (b: number) => (b >= 0x20 && b < 0x60 ? String.fromCharCode(b) : null);
let i = 0;
while (i < prg.length) {
  let j = i;
  while (j < prg.length && ch(prg[j]) !== null) j++;
  if (j - i >= min) {
    const s = [...prg.subarray(i, j)].map((b) => ch(b)).join('');
    const letters = s.replace(/[^A-Z]/g, '').length;
    const words = s.split(' ').filter((w) => /^[A-Z]{2,}[.,!?]?$/.test(w)).length;
    if (letters / s.length > 0.6 && words >= 2 && (!grep || s.includes(grep)))
      console.log(`PRG ${i.toString(16).padStart(5, '0')} (+$${(j - i).toString(16)}) end ${prg[j].toString(16)}: ${s}`);
  }
  i = Math.max(j, i + 1);
}
