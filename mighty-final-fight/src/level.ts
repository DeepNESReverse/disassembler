/**
 * Where a part of a round lies in the cartridge (STATUS §4), as the game's column builder reads it
 * (fixed bank, `$E4DF`-`$E6AA`):
 *
 * - The round `$61` picks the PRG bank put at `$A000` (`$C1F8 + round`: 1, 5, 7, 9, 13; `$22` is the
 *   round, `$C1DF`/`$E547`). Everything below lies in that bank.
 * - The part `$60` picks a 48-byte header at `$AE60 + 48 × part` (`$E66E`, `$E022`):
 *   bytes 0-7 the screen numbers left to right, byte 8 = flags (bits 5-7, `$2A`) | the last screen's
 *   index (bits 0-4, `$2C`), bytes 24-25 the two 2 KB background CHR banks (MMC3 R0/R1, `$E8/$E9`,
 *   the background at `$0000`), bytes 28-43 the background palette.
 * - A screen n is 40 bytes at `$AF00 + 64 × n` (`$E689`-`$E6A8`): 5 rows of 8 blocks, 32 × 32 px
 *   each, row r column c at byte `c + 8 × r` (`$E65A`, `$28` steps by 8 while < `$28`).
 * - A block b is four metatiles at `$B700 + 4 × b` (`$E653`): top-left, top-right, bottom-left,
 *   bottom-right (`$E64F`: 0, 2, 8, 10 into the 4 × 4 tile buffer `$06C0`).
 * - A metatile m is four tiles, `$BB00 + m` top-left, `$BC00 + m` top-right, `$BD00 + m` bottom-left,
 *   `$BE00 + m` bottom-right, and its palette quarter `$BF00 + m` & 3 (`$E61A`-`$E641`).
 * - The playfield is nametable rows 4-23 (`$E5D1`: the column starts at `$2080`, 20 tiles down; its
 *   attributes at `$23C8 + c + 8 × r`): 160 px under the 32-px status bar. The column's first byte is
 *   then set to 0 (`$E5F6`): the blocks' top tile row is never drawn, tile 0 stands there (`drawnTile`).
 */
import { romFile } from './rom.ts';

const file = romFile();
export const PRG = file.subarray(16, 16 + file[4] * 0x4000);
export const CHR = file.subarray(16 + file[4] * 0x4000);
/** A CPU address in the fixed banks (`$C000-$FFFF`, the last 16 KB) as a byte. */
export const fixed = (a: number) => PRG[PRG.length - 0x4000 + (a - 0xc000)];

/** The 8 KB PRG bank each round puts at `$A000` (`$C1F8`). */
export const ROUND_BANK = [0, 1, 2, 3, 4].map((r) => fixed(0xc1f8 + r));
export const ROUNDS = 5;
export const PARTS = 3;
/** The playfield's first nametable row, and its height in tiles. */
export const TOP_ROW = 4;
export const ROWS = 20;

/** A byte of the round's bank at CPU address `a` (`$A000-$BFFF`). */
export const bankByte = (round: number, a: number) => PRG[ROUND_BANK[round] * 0x2000 + (a - 0xa000)];

export interface Part {
  round: number;
  part: number;
  /** Header byte 8's bits 5-7 (`$2A`). */
  flags: number;
  /** The screen numbers left to right (header bytes 0 … last). */
  screens: number[];
  /** The four 1 KB background banks (R0, R0 + 1, R1, R1 + 1). */
  chr: number[];
  palette: number[];
}

export function part(round: number, p: number): Part {
  const h = [...Array(48)].map((_, k) => bankByte(round, 0xae60 + 48 * p + k));
  const last = h[8] & 0x1f;
  return {
    round,
    part: p,
    flags: h[8] & 0xe0,
    screens: h.slice(0, last + 1),
    chr: [h[24] & 0xfe, (h[24] & 0xfe) + 1, h[25] & 0xfe, (h[25] & 0xfe) + 1],
    palette: h.slice(28, 44),
  };
}

/** The part of the whole game (`$67` = round × 3 + part). */
export const partOf = (n: number) => part(Math.floor(n / PARTS), n % PARTS);

/** The block number at block column `c` (0-7), row `r` (0-4) of screen n. */
export const blockOf = (round: number, n: number, c: number, r: number) => bankByte(round, 0xaf00 + 64 * n + c + 8 * r);

/** The metatile at quarter `q` (0 TL, 1 TR, 2 BL, 3 BR) of block b. */
export const metaOf = (round: number, b: number, q: number) => bankByte(round, 0xb700 + 4 * b + q);

/** The tile at the part's tile column `tx`, playfield tile row `ty` (0-19), or −1 outside it. */
export function partTile(p: Part, tx: number, ty: number): number {
  const m = partMeta(p, tx, ty);
  if (m < 0) return -1;
  const table = 0xbb00 + 0x100 * ((tx & 1) + 2 * (ty & 1));
  return bankByte(p.round, table + m);
}

/** The tile the game puts in the nametable: the part's, but tile 0 on the top row (`$E5F6`). */
export const drawnTile = (p: Part, tx: number, ty: number) => (ty === 0 && partMeta(p, tx, ty) >= 0 ? 0 : partTile(p, tx, ty));

/** The metatile under a tile, or −1 outside the part. */
export function partMeta(p: Part, tx: number, ty: number): number {
  const s = tx >> 5;
  if (tx < 0 || ty < 0 || ty >= ROWS || s >= p.screens.length) return -1;
  const b = blockOf(p.round, p.screens[s], (tx & 31) >> 2, ty >> 2);
  return metaOf(p.round, b, ((tx >> 1) & 1) + 2 * ((ty >> 1) & 1));
}

/** The palette quarter (0-3) of a tile: its metatile's `$BF00` byte. */
export function partPalette(p: Part, tx: number, ty: number): number {
  const m = partMeta(p, tx, ty);
  return m < 0 ? 0 : bankByte(p.round, 0xbf00 + m) & 3;
}
