/**
 * A level of DuckTales (USA) as the cartridge holds it (STATUS §4). UxROM: 8 × 16 KB PRG, bank 7
 * fixed at `$C000`, the rest switched at `$8000` by `$FFDE`; 8 KB of CHR RAM the game fills.
 *
 * - The level is `$F6` (0 Amazon, 1 Transylvania, 2 African Mines, 3 Himalayas, 4 Moon; 5-9 the
 *   title, the map and the other screens). `$C7B0`: `$CE57,X` the grid's rows (`$2A`), `$CE61,X` its
 *   columns (`$2B`), `$CF7F/$CF89,X` the grid's address (`$20/$21`, in the fixed bank): a room number
 *   per cell, `$FF` none.
 * - Room `r`: 72 bytes at `$8000 + 72 r` of PRG bank 4 (`$CE2C`, `$CDAF`): 64 macro numbers, row by
 *   row (8 × 8, the screen's eighth row half shown: a room is 256 × 240), then 8 bytes, one per
 *   row, whose bit `$80 >> column` is the macro number's ninth bit (`$CDB8-$CDCC`).
 * - Macro `m` (0-511): 4 block numbers at `$B300 + 4 m` of the level's tile bank `$F7`
 *   (`$CDD2-$CDDF`): top-left, top-right, bottom-left, bottom-right (`$CE28` = 0, 2, 8, 10).
 * - Block `b`: tiles `$BB00/$BC00/$BD00/$BE00 + b` (TL, TR, BL, BR, `$CD80-$CD95`) and `$BF00 + b`:
 *   the palette in the low two bits (`$CD0A-$CD1C` → the attribute byte `$27`), the block's kind in
 *   bits 4-5 (`$CD01-$CD08` → `$28` → `$0580`, the collision map).
 * - Two blocks are put in place by the game itself (`$CD24-$CD7C`): on the Himalayas (`$F6` 3) with
 *   `$A2` set, room `$28`'s macros `$21`/`$29` become block `$88` (kind 0); on the Moon (`$F6` 4)
 *   with `$A1` bit 7, room `$27`'s macros of rows 3 and 4 (`$26 & $38` = `$18`/`$20`) become blocks
 *   `$D6`/`$D7`. See `swaps`.
 * - The background's CHR: list `$F6` of the loader `$C301` (`$C358/$C363,X`): entries of three bytes
 *   (PRG bank << 4 | pages − 1, the source page, the PPU page). The background's pattern table is
 *   PPU `$1000` (`$C106 ORA #$90`).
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

export const LEVEL_NAMES = ['Amazon', 'Transylvania', 'African Mines', 'Himalayas', 'Moon'];
export const LEVELS = 5;

export interface Level {
  l: number;
  name: string;
  cols: number;
  rows: number;
  /** Room number per grid cell, `-1` none. */
  grid: number[];
  /** The tile bank (`$F7`): macros and blocks. */
  set: number;
}

/** The tile bank per level: `$DA10,L` → `$F7` at the level's start (`$D9D7`). */
export const SETS = [0, 1, 2, 3, 4].map((l) => fixed(0xda10 + l));

export function level(l: number): Level {
  const rows = fixed(0xce57 + l);
  const cols = fixed(0xce61 + l);
  const g = fixed(0xcf7f + l) | (fixed(0xcf89 + l) << 8);
  const grid = Array.from({ length: rows * cols }, (_, i) => (fixed(g + i) === 0xff ? -1 : fixed(g + i)));
  return { l, name: LEVEL_NAMES[l], cols, rows, grid, set: SETS[l] };
}

/** Room `r`'s macro number at macro row `my`, column `mx` (0-7 each). */
export function macroOf(r: number, mx: number, my: number): number {
  const base = 0x8000 + 72 * r;
  const lo = banked(4, base + my * 8 + mx);
  const hi = banked(4, base + 0x40 + my) & (0x80 >> mx) ? 0x100 : 0;
  return lo | hi;
}

/** Macro `m`'s 4 blocks (TL, TR, BL, BR). */
export const macro = (set: number, m: number) => [0, 1, 2, 3].map((i) => banked(set, 0xb300 + 4 * m + i));

/** Block `b`'s four tiles (TL, TR, BL, BR), its palette and its kind. */
export function block(set: number, b: number) {
  const tiles = [0xbb00, 0xbc00, 0xbd00, 0xbe00].map((t) => banked(set, t + b));
  const attr = banked(set, 0xbf00 + b);
  return { tiles, palette: attr & 3, kind: (attr >> 4) & 3, attr };
}

/**
 * The game's own block swaps (`$CD24-$CD7C`): `when` names the RAM flag, `room`, the macro places
 * (`$10` = row × 8 + column) and halves (`$02`: 3 TL … 0 BR? see the code) and the block put there.
 */
export interface Swap {
  level: number;
  room: number;
  /** Macro place (row × 8 + column) → block per quarter (TL, TR, BL, BR), `-1` = the room's own. */
  at: Map<number, number[]>;
  flag: string;
}

/** The tile at tile column `tx` (0-31), row `ty` (0-29) of room `r`, with its palette, block and kind. */
export function tileOfRoom(set: number, r: number, tx: number, ty: number, swap?: (mPlace: number, q: number) => number | undefined) {
  const mx = tx >> 2;
  const my = ty >> 2;
  const m = macroOf(r, mx, my);
  const q = ((ty >> 1) & 1) * 2 + ((tx >> 1) & 1);
  let b = banked(set, 0xb300 + 4 * m + q);
  const sw = swap?.(my * 8 + mx, q);
  if (sw !== undefined) b = sw;
  const t = banked(set, [0xbb00, 0xbc00, 0xbd00, 0xbe00][(ty & 1) * 2 + (tx & 1)] + b);
  const attr = banked(set, 0xbf00 + b);
  return { tile: t, palette: attr & 3, block: b, kind: (attr >> 4) & 3, macro: m };
}

/** The tile at world tile (wx, wy) of the level's grid (a room is 32 × 30 tiles). */
export function tileAt(lv: Level, wx: number, wy: number) {
  const cx = Math.floor(wx / 32);
  const cy = Math.floor(wy / 30);
  if (cx < 0 || cy < 0 || cx >= lv.cols || cy >= lv.rows) return undefined;
  const r = lv.grid[cy * lv.cols + cx];
  if (r < 0) return undefined;
  return tileOfRoom(lv.set, r, wx - cx * 32, wy - cy * 30);
}

/** The background pattern table ($1000-$1FFF) level `l`'s CHR list loads (`$C301` list `l`). */
export function bgChr(l: number): Uint8Array {
  const out = new Uint8Array(0x1000);
  const p = fixed(0xc358 + l) | (fixed(0xc363 + l) << 8);
  for (let y = 0; fixed(p + y) < 0x80; y += 3) {
    const e = fixed(p + y);
    const bank = e >> 4;
    const pages = (e & 15) + 1;
    const src = fixed(p + y + 1) << 8;
    const dst = fixed(p + y + 2) << 8;
    for (let i = 0; i < pages * 256; i++) {
      const a = dst + i;
      if (a >= 0x1000 && a < 0x2000) out[a - 0x1000] = banked(bank, src + i);
    }
  }
  return out;
}

/**
 * Whether the game is in a level's play: `$EA` is `$40` while the status bar is split off by
 * sprite 0 (`$C006`, `$C0CE`), 0 on the map, the title and the "LAND CLEAR" screens; `$F6` is the
 * level (0-4). The boss room's scroll (`$CFCC-$D03F`, STATUS §5) sets `$F6` to 5 for its 117 frames
 * while the picture is the level's: `levelOf` keeps the last level then.
 */
export function inPlay(ram: Uint8Array): boolean {
  return ram[0xea] !== 0 && ram[0xf6] < LEVELS;
}

/** The level on screen: `$F6`, or `last` during the boss room's scroll; -1 off play. */
export function levelOf(ram: Uint8Array, last: number): number {
  if (ram[0xea] === 0) return -1;
  return ram[0xf6] < LEVELS ? ram[0xf6] : last;
}
