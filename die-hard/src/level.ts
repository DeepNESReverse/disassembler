/**
 * The floors as the cartridge stores them (STATUS §5). Die Hard is MMC1: PRG 128 KB in eight 16 KB
 * banks (the last fixed at $C000), CHR 128 KB in two 4 KB halves; the field's background is the
 * $1000 half, CHR bank = the floor index (src/experiments/floor-gfx.ts).
 *
 * - **The floor index** is `$0497` (0-7): a new game sets 5 (`LDA #$05` at `$977F`, bank 5), the
 *   stairs `INC` it at `$9D32` and `DEC` it at `$9D8C` (bank 2). The HUD shows it + 29: 1 is floor
 *   30 … 6 floor 35, 7 the roof.
 * - **The floor records**: 18 bytes each at `$8000` of bank 0, record k at 18 × k; `$D630` copies one
 *   (bank 0 in, Y = 18 × `$0497`):
 *     0-1  → `$0485` the block map            2-3   → `$0487` the attributes
 *     4-5  → `$0489` the blocks' tiles        6-7   → the palette, 32 bytes (→ `$0120`, `$D6BA`)
 *     8    → `$048F` the floor's CHR bank (the $1000 half, `$C43D`)
 *     9    → `$0490` the PRG bank the floor's data lies in (`$C469`)
 *     10-11 → `$048B` the blocks' flags      12-13 → `$22/$23` (14 bytes to `$00BE`)
 *     14   → `$0491` the width in screens    15    → `$0492` the height in screens
 *     16-17 → `$048D` a second map, as big as the block map (`$DAA1`: the same index)
 *   All pointers are into the floor's bank at $8000.
 * - **The block map** (`$DA75`): one byte per 16 × 16 block, row by row, `16 × W` blocks a row
 *   (`$0495`); a screen is 15 rows (240 px), so block row r of screen p is map row 15p + r. Block 0
 *   is empty (four tiles `$FF`, `$E126`).
 * - **A block's tiles** (`$E126`): block b ≥ 1 is four tile numbers at `tiles + 4 (b - 1)`: top
 *   left, top right, bottom left, bottom right.
 * - **A block's flags** (`$E4B6`, `$EB6F`): two bytes at `flags + 2 (b - 1)`: a handler (0: none)
 *   and the walls, two bits per 8 × 8 quarter (`$E1B2`: bits 7-6 top left, 5-4 top right, 3-2 bottom
 *   left, 1-0 bottom right).
 * - **The attributes** (`$DD09`): ordinary attribute bytes, one per 32 × 32, `8 W` a row; a screen
 *   has 8 attribute rows, the eighth half used (block rows 14 of each screen take its low nibble).
 */
import { romFile } from './rom.ts';

const file = romFile();
/** PRG ROM, 128 KB: bank n (16 KB) at n × 0x4000. */
export const prg = file.subarray(16, 16 + 0x20000);
/** CHR ROM, 128 KB. */
export const chr = file.subarray(16 + 0x20000, 16 + 0x40000);

export interface Floor {
  index: number;
  bank: number;
  chrBank: number;
  /** Screens across and down. */
  wScreens: number;
  hScreens: number;
  /** Blocks across and down (16 × wScreens, 15 × hScreens). */
  w: number;
  h: number;
  map: number;
  attrs: number;
  tiles: number;
  palette: number;
  flags: number;
  map2: number;
  record: Uint8Array;
}

export const FLOORS = 8;

/** A pointer of the floor's bank as a PRG offset. */
const at = (bank: number, cpu: number) => bank * 0x4000 + (cpu - 0x8000);
const word = (r: Uint8Array, i: number) => r[i] | (r[i + 1] << 8);

export function floor(k: number): Floor {
  const record = prg.subarray(18 * k, 18 * k + 18);
  const bank = record[9];
  const wScreens = record[14];
  const hScreens = record[15];
  return {
    index: k,
    bank,
    chrBank: record[8],
    wScreens,
    hScreens,
    w: 16 * wScreens,
    h: 15 * hScreens,
    map: at(bank, word(record, 0)),
    attrs: at(bank, word(record, 2)),
    tiles: at(bank, word(record, 4)),
    palette: at(bank, word(record, 6)),
    flags: at(bank, word(record, 10)),
    map2: at(bank, word(record, 16)),
    record,
  };
}

/** The block at block column x, block row y (y counted 15 to a screen). */
export const blockAt = (f: Floor, x: number, y: number) => prg[f.map + y * f.w + x];

/** A block's four tile numbers (top left, top right, bottom left, bottom right). */
export function blockTiles(f: Floor, b: number): number[] {
  if (b === 0) return [0xff, 0xff, 0xff, 0xff];
  const o = f.tiles + 4 * (b - 1);
  return [prg[o], prg[o + 1], prg[o + 2], prg[o + 3]];
}

/** A block's flags: the handler and the wall bits. */
export function blockFlags(f: Floor, b: number): [number, number] {
  if (b === 0) return [0, 0x55];
  const o = f.flags + 2 * (b - 1);
  return [prg[o], prg[o + 1]];
}

/** The palette (0-3) of the block at block column x, block row y. */
export function blockPalette(f: Floor, x: number, y: number): number {
  const page = Math.floor(y / 15);
  const r = y % 15;
  const attrRow = page * 8 + (r >> 1);
  const a = prg[f.attrs + attrRow * f.wScreens * 8 + (x >> 1)];
  const nibble = r & 1 ? a >> 4 : a & 0x0f;
  return (x & 1 ? nibble >> 2 : nibble) & 3;
}

/** The floor's background colours (16) as the record's palette gives them. */
export const paletteOf = (f: Floor) => Array.from(prg.subarray(f.palette, f.palette + 16));
