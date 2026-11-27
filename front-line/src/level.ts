/**
 * The field of Front Line, decoded from the PRG (STATUS §4). One round is one field, 64 tiles wide
 * and 16 pages of 30 rows tall (512 × 3 840 px), page 0 at the bottom (the start) and page 15 at the
 * top (the fort). The game builds it a row at a time as it scrolls up (`$E6D5`, the NMI writes the
 * row at `$EA09`):
 *
 * - The row is first all tile `$6A` (the bare ground, `$E713`: 64 tiles at `$022C`).
 * - `$F19F` then lays the page's stamps over it. The page pointers are at `$F1F9` (16 words, the
 *   page `$16`). A page is a run of 8-byte records, each starting with `$00` (a record whose first
 *   byte is not 0 ends the page):
 *     +0 `$00`, +1 how many times the pattern is laid, +2 its height in rows, +3 its width in
 *     columns, +4 its top row, +5 its left column (0-63), +6/+7 the pattern (rows of +3 tiles).
 *   Each lay after the first goes +2 rows lower (`$F1DA`: `$04 += $02`). Row mode (`$E926`) copies
 *   the pattern's row `$1A - top` to `$022C + left` when `top <= $1A < top + height`.
 * - The row number `$1A` carries the nametable: an odd page is drawn into `$2000` (rows 0-29), an
 *   even one into `$2800` (rows `$20-$3D`), and its stamps' top rows say so.
 * - The attributes (`$E774`): the page's pointer at `$FD5A`, 8 rows of 16 bytes, each byte the
 *   usual four 16 × 16 quarters of a 32 × 32 square of the 64-column field. The pointer is into
 *   RAM `$0450-$06FF`, a copy of CHR `$0A00-$0CAF` (`$FD33`): see `attribute`.
 */
import { romFile } from './rom.ts';

/** The 16 KB PRG (NROM-128: seen at $8000 and again at $C000). */
export const prg = romFile().subarray(16, 16 + 0x4000);
/** The 8 KB CHR. */
export const chr = romFile().subarray(16 + 0x4000, 16 + 0x6000);

const at = (cpu: number) => prg[cpu & 0x3fff];
const word = (cpu: number) => at(cpu) | (at(cpu + 1) << 8);

export const PAGES = 16;
export const ROWS = 30;
export const COLS = 64;
export const GROUND = 0x6a;

export interface Stamp {
  /** The record's CPU address. */
  at: number;
  count: number;
  height: number;
  width: number;
  /** The top row as the record has it (with the nametable's `$20` on an even page). */
  top: number;
  left: number;
  pattern: number;
}

/** The page's stamps, as `$F19F` reads them. */
export function stamps(page: number): Stamp[] {
  const out: Stamp[] = [];
  let p = word(0xf1f9 + 2 * page);
  do {
    out.push({ at: p, count: at(p + 1), height: at(p + 2), width: at(p + 3), top: at(p + 4), left: at(p + 5), pattern: word(p + 6) });
    p += 8;
  } while (at(p) === 0);
  return out;
}

/** The row's number as `$1A` has it on `page`. */
export const rowCode = (page: number, row: number) => row | (page & 1 ? 0 : 0x20);

/** One row of the field, 64 tiles: what `$E713` + `$F19F` leave at `$022C`. */
export function fieldRow(page: number, row: number): Uint8Array {
  const out = new Uint8Array(COLS).fill(GROUND);
  const r = rowCode(page, row);
  for (const s of stamps(page)) {
    let top = s.top;
    for (let k = 0; k < s.count; k++, top = (top + s.height) & 0xff) {
      if (r < top || r >= top + s.height) continue;
      const base = (r - top) * s.width;
      for (let x = 0; x < s.width; x++) out[(s.left + x) & 0x3f] = at(s.pattern + base + x);
    }
  }
  return out;
}

/**
 * The attribute byte of 32 × 32 square (row `r` 0-7, column `c` 0-15) of `page`. The page's pointer
 * at `$FD5A` is into RAM: `$FD33` copies the pattern tables from `$0A00` to `$0450-$06FF` as a round
 * starts, so the attributes are CHR bytes, a strip of 16-byte rows the pages take windows of.
 */
export const attribute = (page: number, r: number, c: number) => chr[0x0a00 + word(0xfd5a + 2 * page) - 0x0450 + r * 16 + c];

/** The palette number (0-3) of the tile at `row`, `col` of `page`. */
export function paletteOf(page: number, row: number, col: number): number {
  const a = attribute(page, row >> 2, col >> 2);
  return (a >> ((((row >> 1) & 1) << 2) | (((col >> 1) & 1) << 1))) & 3;
}

/** The whole field, row 0 the top (page 15's row 0), as tiles and palette numbers. */
export function field(): { tiles: Uint8Array; pals: Uint8Array; height: number } {
  const height = PAGES * ROWS;
  const tiles = new Uint8Array(COLS * height);
  const pals = new Uint8Array(COLS * height);
  for (let page = 0; page < PAGES; page++)
    for (let row = 0; row < ROWS; row++) {
      const y = (PAGES - 1 - page) * ROWS + row;
      tiles.set(fieldRow(page, row), y * COLS);
      for (let c = 0; c < COLS; c++) pals[y * COLS + c] = paletteOf(page, row, c);
    }
  return { tiles, pals, height };
}
