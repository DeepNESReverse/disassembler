/**
 * Dirty Harry's level format, read from the cartridge in place (STATUS §4 has the experiments).
 *
 * - **A column** of the map is 16 px wide and 224 px (14 blocks) tall: two bytes, the top strip's id
 *   and the bottom strip's id (`$A733-$A767`, bank $1D at $A000: `($EA),Y` with Y = 0/1 at column
 *   `$E6/$E7` × 2). An id ≥ $78 is read as 0 (`$A867`).
 * - **A strip** is 14 blocks of 5 bytes (70 bytes), at `id × 70` in the level's strip bank (the offsets
 *   table `$A8A0`, bank $1D). The top half of a column is blocks 0-6 of its top strip, the bottom
 *   half blocks 7-13 of its bottom strip (`$A525-$A56B`: seven blocks from `$E8`, 5 bytes apart).
 * - **A block** (16 × 16): byte 0 the attribute (the palette in every quadrant, masked `$CC` and
 *   shifted for the column, `$A4F3-$A50C`), bytes 1-4 the tiles top-left, bottom-left, top-right,
 *   bottom-right (`$A541-$A551`: the left column takes bytes 1-2, the right one 3-4, `$0593`).
 * - **The banks** (`$FFA2`: R6 = A, R7 = $1D): the map pointer table is `$8000` of bank 4, entry
 *   `$AA2E[$CA] + $0526` (bank 5 when `$0526` = 0 and `$CA` ≠ 0, `$A716`); the strips are in bank
 *   `$A4CB[$CA]` (bank 1 for `$CA` = 0 when `$061D` or `$061E` is set, `$A4D2-$A4E9`).
 */
import { romFile } from '../libs/kit/src/rom.ts';

const rom = romFile();
export const PRG = rom.subarray(16, 16 + rom[4] * 0x4000);
export const CHR = rom.subarray(16 + rom[4] * 0x4000, 16 + rom[4] * 0x4000 + rom[5] * 0x2000);

/** A byte of PRG bank `bank` (8 KB) at CPU address `a` ($8000-$9FFF or $A000-$BFFF as mapped). */
export const prgAt = (bank: number, a: number) => PRG[bank * 0x2000 + (a & 0x1fff)];
const word = (bank: number, a: number) => prgAt(bank, a) | (prgAt(bank, a + 1) << 8);

/** The map pointer for level `ca` ($CA), part `part` ($0526): [bank, CPU address]. */
export function mapPointer(ca: number, part: number): [number, number] {
  const bank = part === 0 && ca !== 0 ? 5 : 4;
  const i = prgAt(0x1d, 0xaa2e + ca) + part;
  return [bank, word(bank, 0x8000 + i * 2)];
}

/** The strip bank of level `ca` (`$A4CB`; `inside`: `$061D`/`$061E` set on level 1). */
export const stripBank = (ca: number, inside = false) => (ca === 0 && inside ? 1 : prgAt(0x1d, 0xa4cb + ca));

/** The strip's PRG offset for id `id` in bank `bank` (`$A8A0` table, + $8000). */
export function stripOffset(bank: number, id: number): number {
  if (id >= 0x78) id = 0;
  return bank * 0x2000 + word(0x1d, 0xa8a0 + id * 2);
}

export interface Block { attr: number; tiles: [number, number, number, number] }

/** Block `b` (0-13, top down) of a column whose strips are `top`, `bottom`. */
export function blockOf(bank: number, top: number, bottom: number, b: number): Block {
  // b 20: the bottom strip's block 6 (its byte gives block 7's attribute, render.ts).
  const o = b === 20 ? stripOffset(bank, bottom) + 30 : stripOffset(bank, b < 7 ? top : bottom) + b * 5;
  return { attr: PRG[o], tiles: [PRG[o + 1], PRG[o + 2], PRG[o + 3], PRG[o + 4]] };
}

/** The column's two strip ids at column `c` of the map at [bank, address]. */
export function columnIds([bank, a]: [number, number], c: number): [number, number] {
  return [prgAt(bank, a + c * 2), prgAt(bank, a + c * 2 + 1)];
}
