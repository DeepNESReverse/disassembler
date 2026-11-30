/**
 * The cartridge's banks, as the tools read them. Menace Beach is mapper 11 (Color Dreams): the PRG is 64 KB in two 32 KB banks switched whole at $8000-$FFFF by the low bits of a write to the
 * ROM; the CHR is 64 KB in eight 8 KB banks, by the high nibble. (The level data follows in later
 * sections.)
 */
import { romFile } from './rom.ts';

const file = romFile();
/** PRG ROM, 64 KB: bank 0 at file offset 0, bank 1 at 0x8000; each is the whole $8000-$FFFF. */
export const prg = file.subarray(16, 16 + 0x10000);
/** CHR ROM, 64 KB. */
export const chr = file.subarray(16 + 0x10000, 16 + 0x20000);
