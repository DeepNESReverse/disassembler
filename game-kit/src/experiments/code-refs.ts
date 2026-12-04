/**
 * Every instruction in the PRG that names an address — absolute (abs, abs,X/Y, indirect) or, for a
 * cell below $100, zero page (zp, zp,X/Y, (zp,X), (zp),Y): where the game reads or writes a RAM cell
 * or a register, found in the cartridge without running it. (Every byte is tried as an opcode, so
 * data may show up too.)
 *
 *   node --experimental-strip-types --no-warnings libs/kit/src/experiments/code-refs.ts <address hex> … [--window 2000|4000|8000] [--illegal]
 *
 *   address …  the CPU addresses looked for (hex: 0d, 0511, 4016)
 *   --window   the PRG bank size the CPU address printed beside each hit is worked out with — 2000:
 *              8 KB banks, even ones at $8000 and odd ones at $A000, the last 16 KB at $C000 (MMC3);
 *              4000: 16 KB banks at $8000, the last at $C000 (MMC1, UxROM); 8000: 32 KB at $8000
 *              (AxROM, NROM-256). Default: by the cartridge's mapper. The PRG offset is exact either way.
 *   --illegal  undocumented opcodes too (left out by default: in data they are mostly noise)
 * From ducktales-2 (the copy most games have; its `../level.ts` PRG and MMC3 layout made generic,
 * the undocumented opcodes left out unless asked).
 */
import { OPCODES, disassemble } from '@xromdev/cpu6502';
import { romFile } from '../rom.ts';
import { flag, hexList, need, opt, positional } from './args.ts';

const wants = hexList(positional().join(','));
need(wants.length, 'code-refs.ts <address hex> … [--window 2000|4000|8000]');
const rom = romFile();
const start = 16 + (rom[6] & 4 ? 512 : 0);
const prg = rom.subarray(start, start + rom[4] * 0x4000);
const mapper = (rom[6] >> 4) | (rom[7] & 0xf0);
const window =
  opt('window') !== undefined
    ? parseInt(opt('window')!, 16)
    : mapper === 4
      ? 0x2000
      : mapper === 7 || ((mapper === 0 || mapper === 3) && prg.length > 0x4000)
        ? 0x8000
        : 0x4000;
/** A CPU address the PRG offset `o` can be read at. */
function cpuOf(o: number): number {
  if (prg.length <= 0x4000) return 0xc000 + (o & 0x3fff);
  if (window === 0x8000) return 0x8000 + (o & 0x7fff);
  if (o >= prg.length - 0x4000) return 0xc000 + (o - (prg.length - 0x4000));
  if (window === 0x2000) return 0x8000 + (o & 0x1fff) + (o & 0x2000);
  return 0x8000 + (o & 0x3fff);
}
const illegal = flag('illegal');
console.log(`PRG ${prg.length / 1024} KB, mapper ${mapper}, banks of $${window.toString(16)}`);
for (const want of wants) {
  console.log(`== $${want.toString(16)}`);
  let n = 0;
  for (let o = 0; o + 2 < prg.length; o++) {
    const op = OPCODES[prg[o]];
    if (!op || (!op.official && !illegal)) continue;
    const zp = ['zp', 'zpx', 'zpy', 'izx', 'izy'].includes(op.mode);
    if (!zp && !['abs', 'abx', 'aby', 'ind'].includes(op.mode)) continue;
    if (zp ? want > 0xff || prg[o + 1] !== want : (prg[o + 1] | (prg[o + 2] << 8)) !== want) continue;
    n++;
    console.log(`   PRG ${o.toString(16).padStart(5, '0')} (bank ${Math.floor(o / window)}): ${disassemble(prg.subarray(o, o + 3), cpuOf(o))[0]}`);
  }
  console.log(`   ${n} instructions`);
}
