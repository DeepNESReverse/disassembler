/**
 * A level of DuckTales 2 (USA) as the cartridge holds it (STATUS §4). UxROM: 8 × 16 KB PRG, bank 7
 * fixed at `$C000`, the rest switched at `$8000` by `$D391` (the bank in `$12`); 8 KB of CHR-RAM the
 * game fills.
 *
 * - The level is `$C8` (0 Niagara, 1 Bermuda, 2 Egypt, 3 Mu, 4 Scotland, 5 the secret underground
 *   of Scotland, 6 the ship of the last level). The loader (`$C180-$C1BE`) copies a 20-byte header
 *   from PRG bank 4 to `$4B-$5E`; its address is the word at `$AE1F + X` of bank 0 (X = 27 × level,
 *   `src/experiments/level-header.ts`). Levels 1 and 6 share one header (the ship is Bermuda's map),
 *   levels 4 and 5 differ only in the grid.
 * - Header: `$4B` the grid (8 columns × 6 rows of room numbers, 0 = none: `$CA7A-$CA88`,
 *   `$C92A-$C938`), `$4D/$4F/$51/$53` the macro tables (a macro's top-left, top-right, bottom-left,
 *   bottom-right block: `$C98E-$C9B1`, `$CB06-$CB2F`), `$55/$57/$59/$5B` the block tile tables (a
 *   block's top-left, top-right, bottom-left, bottom-right tile: `$CBBD-$CC0E`, `$CDC2-$CDE3`), `$5D`
 *   the block palettes (2 bits each, four blocks a byte: `$C9B4-$C9CC`).
 * - Room `r` (1-255): 64 macro numbers, row by row (8 × 8 macros of 32 × 32 px: a room is 256 × 256),
 *   at `$8000 + word($8000) + 64 r` of bank 4, running on into bank 5 past `$BFFF` (`$CA96-$CAE7`,
 *   `$C93D-$C98B`).
 * - Block numbers from `$A0` up are solid (`$C8A4`: they set the room's collision bit at `$052E`); a
 *   missing room is block `$A0` throughout (`$CA8A-$CA91`, `$C93A`).
 */
import { parseRom } from '../libs/nes/src/nes.ts';
import { romFile } from './rom.ts';

export const cart = parseRom(romFile());
export const prg = cart.prg;
/** A byte of the fixed bank (`$C000-$FFFF` = PRG bank 7). */
export const fixed = (a: number) => prg[0x1c000 + (a - 0xc000)];
/** A byte at CPU `a` ($8000-$BFFF) with 16 KB bank `bank` there. */
export const banked = (bank: number, a: number) => prg[bank * 0x4000 + (a - 0x8000)];
/** A CPU address in 16 KB bank `bank` ($8000-$BFFF) or the fixed bank ($C000-$FFFF) as a PRG offset. */
export function prgAt(bank: number, a: number): number {
  return a >= 0xc000 ? 0x1c000 + (a - 0xc000) : bank * 0x4000 + (a - 0x8000);
}
const word = (bank: number, a: number) => banked(bank, a) | (banked(bank, a + 1) << 8);

export const LEVEL_NAMES = [
  'Niagara',
  'Bermuda',
  'Egypt',
  'Mu',
  'Scotland',
  'Scotland: the secret underground',
  'The ship',
];
export const LEVELS = 7;
export const COLS = 8;
export const ROWS = 6;

export interface Level {
  l: number;
  name: string;
  /** Room number per grid cell (8 × 6, row by row), 0 = none. */
  grid: number[];
  /** The header's tables (CPU addresses in bank 4). */
  macroTables: number[];
  tileTables: number[];
  palettes: number;
}

/** The header's address in bank 4: the word at bank 0's `$AE1F + 27 l` (`$C1A8-$C1AB`). */
export const headerAt = (l: number) => word(0, 0xae1f + 27 * l);

export function level(l: number): Level {
  const h = headerAt(l);
  const w = (i: number) => word(4, h + i);
  const g = w(0);
  const grid = Array.from({ length: COLS * ROWS }, (_, i) => banked(4, g + i));
  return {
    l,
    name: LEVEL_NAMES[l],
    grid,
    macroTables: [2, 4, 6, 8].map(w),
    tileTables: [10, 12, 14, 16].map(w),
    palettes: w(18),
  };
}

/** A byte of banks 4-5 read as one run (`$CAD4-$CAE7`: past `$BFFF` the read goes on in bank 5). */
const roomByte = (a: number) => prg[4 * 0x4000 + (a - 0x8000)];

/** Room `r`'s macro at macro column `mx`, row `my` (0-7 each). */
export function macroOf(r: number, mx: number, my: number): number {
  return roomByte(0x8000 + word(4, 0x8000) + 64 * r + my * 8 + mx);
}

/** The block at quarter `q` (0 TL, 1 TR, 2 BL, 3 BR) of macro `m`. */
export const blockOf = (lv: Level, m: number, q: number) => banked(4, lv.macroTables[q] + m);

/** Block `b`'s tile at quarter `q` (0 TL, 1 TR, 2 BL, 3 BR). */
export const blockTile = (lv: Level, b: number, q: number) => banked(4, lv.tileTables[q] + b);
/** Block `b`'s palette (0-3). */
export const blockPalette = (lv: Level, b: number) =>
  (banked(4, lv.palettes + (b >> 2)) >> (2 * (b & 3))) & 3;

/** The tile at world tile (wx, wy): rooms are 32 × 32 tiles, the grid 8 × 6 rooms. */
export function tileAt(lv: Level, wx: number, wy: number) {
  if (wx < 0 || wy < 0 || wx >= COLS * 32 || wy >= ROWS * 32) return undefined;
  const r = lv.grid[(wy >> 5) * COLS + (wx >> 5)];
  const tx = wx & 31;
  const ty = wy & 31;
  const m = r ? macroOf(r, tx >> 2, ty >> 2) : -1;
  const q = ((ty >> 1) & 1) * 2 + ((tx >> 1) & 1);
  const b = r ? blockOf(lv, m, q) : 0xa0;
  const t = blockTile(lv, b, (ty & 1) * 2 + (tx & 1));
  return { tile: t, palette: blockPalette(lv, b), block: b, macro: m, room: r, solid: b >= 0xa0 };
}

/** The map's height of a room: the screen shows a room's top 240 px (15 blocks, `$CB4C-$CB84`). */
export const ROOM_H = 240;

/** The tile at map tile (tx, ty), where a room is 32 × 30 tiles (its bottom two rows never shown). */
export function mapTile(lv: Level, tx: number, ty: number) {
  if (ty < 0) return undefined;
  return tileAt(lv, tx, Math.floor(ty / 30) * 32 + (ty % 30));
}

/**
 * Whether a level is in play: `$8A` is 1 while a level runs (0 on the title and the world map), the
 * status bar's sprite 0 is placed (`$0200` below `$F0`: `$C6EC-$C6F3` splits the screen only then)
 * and `$C8` is a level.
 */
export function inPlay(ram: Uint8Array): boolean {
  return ram[0x8a] === 1 && ram[0x200] < 0xf0 && ram[0xc8] < LEVELS;
}
