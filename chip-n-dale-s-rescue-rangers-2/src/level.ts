/**
 * An area of Chip 'n Dale Rescue Rangers 2 as the cartridge holds it (STATUS §4).
 *
 * - **The header** (25 bytes in PRG bank 2, read by `$D903`):
 *   0 background CHR (`$1D`, 4 KB at PPU $0000), 1 sprite CHR (`$1E`, PPU $1000), 2 the first grid
 *   column/16 (`$AE/$AF/$13/$14`), 3 the first grid row (`$B2/$B3/$19/$1A`), 4 `$0314`, 5 `$02FC`,
 *   6 flags (`$74`), 7-8 the screen grid (`$7B/$7C`, bank 3), 9-10 `$7D/$7E` (bank 3), 11-12 the
 *   block set (`$80/$81`, bank 3), 13-14 the block list (`$77/$78`, bank 3), 15-16 the spawn list
 *   (`$79/$7A`, bank 3), 17 the MMC1 control (`$C27C`: mirroring), 18 `$2C` (to `$0600` on
 *   start), 19 the music (`$CE20`), 20 `$7F`, 21 `$98`, 22-23 the background palette (bank 3,
 *   16 bytes to `$05AE`), 24 the sprite colours (`$DA0B`: bank 3 `$B460 + n` to the places
 *   `$DA3F` lists).
 * - **The grid** (`$CA31`): 8 × 8 bytes, a screen number + 1 per cell (0 = none), the cell for
 *   column x (16 px) and row y (16 px) is `(x >> 4 & 7) | (y >> 4 & 7) << 3`.
 * - **A screen** `s`: `$8000 + s` and `$8100 + s` of PRG bank 0 are its address, the high byte's two
 *   top bits its 16 KB bank (`$CA66-$CA7F`); 16 × 15 block numbers, rows top down (`$C99B`,
 *   `$CB91`).
 * - **A block** `b` of the set at `base`: its tiles at `base + b` (top-left), `+$100` (top-right),
 *   `+$200` (bottom-left), `+$300` (bottom-right) (`$CA1A`, `$CC21`, `$CC44`); its palette in the
 *   two bits `2 (b & 3)` of `base + $400 + (b >> 2)` (`$CA86`).
 * - **The block list** (`$77`): two bytes each, a column x and `v`: block `$F0 | v >> 4` goes in row
 *   `v & 15` of that column when the column is built (`$CBA7-$CBCD`).
 */
import { parseRom } from '../libs/nes/src/nes.ts';
import { romFile } from './rom.ts';

export const cart = parseRom(romFile());
export const prg = cart.prg;
export const chr = cart.chr;
/** A byte of the fixed bank (`$C000-$FFFF` = PRG bank 7). */
export const fixed = (a: number) => prg[0x1c000 + (a - 0xc000)];
/** A byte at CPU `a` ($8000-$BFFF) with 16 KB bank `bank` there. */
export const banked = (bank: number, a: number) => prg[bank * 0x4000 + (a - 0x8000)];

/** The first area header and the bonus game's (`$D8DE`); the play areas lie between, 25 bytes each. */
export const FIRST_HEADER = 0xb9b5;
export const BONUS_HEADER = 0xbd07;
export const HEADER_SIZE = 25;

export interface Area {
  header: number;
  bytes: number[];
  bgChr: number;
  sprChr: number;
  startCol: number;
  startRow: number;
  flags: number;
  grid: number;
  gridB: number;
  set: number;
  blockList: number;
  spawnList: number;
  control: number;
  music: number;
  palette: number[];
  /** Screen numbers by cell (−1 = none), 8 × 8. */
  cells: number[];
}

/** The background palette (16 colours) an area's header loads (`$D9B2-$D9CB`, `$D9DA-$D9EF`). */
function bgPalette(bytes: number[]): number[] {
  const p: number[] = [];
  const at = bytes[22] | (bytes[23] << 8);
  for (let i = 0; i < 16; i++) p.push(banked(3, at + i));
  if (bytes[21] & 0x80) for (let i = 0; i < 16; i += 4) p[i] = 0x14;
  return p;
}

export function area(header: number): Area {
  const bytes = Array.from({ length: HEADER_SIZE }, (_, i) => banked(2, header + i));
  const grid = bytes[7] | (bytes[8] << 8);
  const cells = Array.from({ length: 64 }, (_, i) => banked(3, grid + i) - 1);
  return {
    header,
    bytes,
    bgChr: bytes[0],
    sprChr: bytes[1],
    startCol: bytes[2],
    startRow: bytes[3],
    flags: bytes[6],
    grid,
    gridB: bytes[9] | (bytes[10] << 8),
    set: bytes[11] | (bytes[12] << 8),
    blockList: bytes[13] | (bytes[14] << 8),
    spawnList: bytes[15] | (bytes[16] << 8),
    control: bytes[17],
    music: bytes[19],
    palette: bgPalette(bytes),
    cells,
  };
}

/** Where screen `s`'s 240 block numbers are: its 16 KB bank and address. */
export function screenAt(s: number): { bank: number; addr: number } {
  const lo = banked(0, 0x8000 + s);
  const hi = banked(0, 0x8100 + s);
  return { bank: (hi >> 6) & 3, addr: lo | (((hi & 0x3f) | 0x80) << 8) };
}

/** The block number at column `c` (0-15), row `r` (0-14) of screen `s`. */
export function screenBlock(s: number, c: number, r: number): number {
  const { bank, addr } = screenAt(s);
  return banked(bank, addr + r * 16 + c);
}

/** Block `b`'s four tiles (TL, TR, BL, BR) and palette in the set at `set` (bank 3). */
export function block(set: number, b: number) {
  const tiles = [0, 0x100, 0x200, 0x300].map((o) => banked(3, set + o + b));
  const palette = (banked(3, set + 0x400 + (b >> 2)) >> (2 * (b & 3))) & 3;
  return { tiles, palette };
}

/** The block list's entries (column, row, block), while the columns grow. */
export function blockList(a: Area): { col: number; row: number; block: number }[] {
  const out: { col: number; row: number; block: number }[] = [];
  let p = a.blockList;
  let last = -1;
  for (let i = 0; i < 256; i++) {
    const col = banked(3, p);
    if (col < last || col === 0xff) break;
    const v = banked(3, p + 1);
    out.push({ col, row: v & 15, block: 0xf0 | (v >> 4) });
    last = col;
    p += 2;
  }
  return out;
}

/** The grid's used extent: columns and rows of cells that hold a screen. */
export function extent(a: Area) {
  let c0 = 8;
  let c1 = -1;
  let r0 = 8;
  let r1 = -1;
  for (let i = 0; i < 64; i++) {
    if (a.cells[i] < 0) continue;
    const c = i & 7;
    const r = i >> 3;
    c0 = Math.min(c0, c);
    c1 = Math.max(c1, c);
    r0 = Math.min(r0, r);
    r1 = Math.max(r1, r);
  }
  return { c0, c1, r0, r1 };
}

/** Every play area's header, in the cartridge's order (`$B9B5` up to the bonus game), and the three after it the stage lists name. */
export const AREA_HEADERS: number[] = [
  ...Array.from({ length: (BONUS_HEADER - FIRST_HEADER) / HEADER_SIZE }, (_, i) => FIRST_HEADER + i * HEADER_SIZE),
  0xbd20,
  0xbd39,
  0xbd52,
];
