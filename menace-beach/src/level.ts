/**
 * The levels as the cartridge stores them (STATUS §5). Menace Beach is mapper 11 (Color Dreams): the
 * PRG is 64 KB in two 32 KB banks switched whole at $8000-$FFFF, the CHR 64 KB in eight 8 KB banks.
 *
 * - A level is a list of 2-byte block pointers in bank 0 (`LISTS`), each list opened by `$FFFF`.
 *   The game walks it with `$EC/$ED` (`$8612` forward, `$861E` back, `$8671` reads an entry).
 * - A block is 107 bytes in bank 1 at $8000 + pointer (`$FF03` sets the pointer's top bit and
 *   switches to bank 1): `01 04 18` (?, 4 columns, 24 rows), 96 tiles row by row (4 a row), six
 *   attribute bytes (one per 4 rows of the 4 columns, as the PPU's), two more bytes.
 * - The game copies a block's column to nametable rows 0-23 (`$FF1A`, step `$03D1` = 4) and its
 *   attribute byte column after it (`$FF79`); the status bar above is another nametable (sprite-0
 *   split, `$83A3`).
 */
import { romFile } from './rom.ts';

const file = romFile();
/** PRG ROM, 64 KB: bank 0 at file offset 0, bank 1 at 0x8000; each is the whole $8000-$FFFF. */
export const prg = file.subarray(16, 16 + 0x10000);
/** CHR ROM, 64 KB. */
export const chr = file.subarray(16 + 0x10000, 16 + 0x20000);

export const BLOCK_BYTES = 0x6b;
export const BLOCK_COLUMNS = 4;
export const BLOCK_ROWS = 24;

/** A 16-bit word of bank 0 at a CPU address. */
const word0 = (a: number) => prg[a - 0x8000] | (prg[a - 0x8000 + 1] << 8);

/** The lists' `$FFFF` marks, bank 0, in order: twelve long lists from $A901, then short ones. */
export const LIST_MARKS = [0xa901, 0xa9a3, 0xaa4d, 0xab0f, 0xabbd, 0xac3f, 0xacf1, 0xad93, 0xae37, 0xaef7, 0xaf91, 0xb031];

/** The block pointers of the list opened at mark `at`, up to the next `$FFFF`. */
export function listAt(at: number): number[] {
  const out: number[] = [];
  for (let a = at + 2; ; a += 2) {
    const w = word0(a);
    if (w === 0xffff) return out;
    out.push(w);
  }
}

export interface Block {
  pointer: number;
  /** 24 rows × 4 tiles. */
  tiles: Uint8Array;
  /** Six attribute bytes, rows 0-3, 4-7, … 20-23. */
  attributes: Uint8Array;
}

export function block(pointer: number): Block {
  const o = 0x8000 + (pointer & 0x7fff);
  return {
    pointer,
    tiles: prg.subarray(o + 3, o + 3 + BLOCK_COLUMNS * BLOCK_ROWS),
    attributes: prg.subarray(o + 3 + 96, o + 3 + 96 + 6),
  };
}
