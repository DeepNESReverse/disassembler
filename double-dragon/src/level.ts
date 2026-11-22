/**
 * Where an area's background lies in the cartridge (STATUS §4), as the game's builders read it (fixed
 * bank: the whole-screen draw `$C3A1`-`$C43D`, the column and tile writers `$C700`, `$C7F5`, the
 * lookups `$C991`, `$C9D1`, `$CA03`-`$CA93`):
 *
 * - The area is the mission `$3D` (0-3) and its section `$3E`. `$C991`: y = mission × 8 + section × 2
 *   indexes three fixed-bank tables: `$C000,y` the area's screen map, `$C01E,y` the PRG bank the
 *   screens lie in (16 KB at `$8000`, `$FEEE`), `$C03C,y` a byte per page: the background palette
 *   (`$04F4`, `$CB50`; `$ED38` loads 16 colours from `$EECE + 2 × it`).
 * - The map: a byte a 256 × 240 px page, eight pages a row (`$CA03`: page row × 8 + the camera's x high
 *   byte & 7). The byte is an offset into the bank's screen table at `$8000`: a word to the screen's
 *   30 row pointers, a word to its attribute bytes.
 * - A row is 32 tile bytes. Rows are shared between screens (the same pointer): that is the packing.
 * - The background's CHR (MMC1 4 KB at `$1000`, `$010A`) is one bank an area, from bank 6's table at
 *   `$9BEF` (5 bytes an area, in the areas' order; its byte 0, `$FEC6`).
 * - Mission 1's warehouse (mission 0 section 1) has no map (its pointer is 0): it is one screen drawn
 *   by the command stream at `$C280` from bank 2 (`special.ts`).
 */
import { romFile } from './rom.ts';

const file = romFile();
export const PRG = file.subarray(16, 16 + file[4] * 0x4000);
export const CHR = file.subarray(16 + file[4] * 0x4000);
/** A CPU address in the fixed bank (`$C000-$FFFF`, the last 16 KB) as a byte. */
export const fixed = (a: number) => PRG[PRG.length - 0x4000 + (a - 0xc000)];
export const fixedWord = (a: number) => fixed(a) | (fixed(a + 1) << 8);
/** A CPU address `$8000-$BFFF` under 16 KB bank `bank`, as a PRG offset. */
export const prgOf = (bank: number, a: number) => bank * 0x4000 + (a & 0x3fff);
const word = (bank: number, a: number) => PRG[prgOf(bank, a)] | (PRG[prgOf(bank, a + 1)] << 8);

/** The areas in the game's order: [mission `$3D`, section `$3E`]. */
export const AREAS: [number, number][] = [
  [0, 0], [0, 1], [1, 0], [2, 0], [2, 1], [2, 2], [2, 3], [3, 0], [3, 1], [3, 2],
];
export const AREA_NAMES = [
  'Mission 1 — the city streets',
  'Mission 1 — the warehouse',
  'Mission 2 — the industrial area and the building',
  'Mission 3 — the forest',
  'Mission 3 — the purple cave',
  'Mission 3 — the blue cave',
  'Mission 3 — the rock ledges',
  "Mission 4 — the hideout's halls",
  "Mission 4 — the hideout's tower",
  "Mission 4 — Willy's room",
];
export const areaOf = (mission: number, section: number) =>
  AREAS.findIndex(([m, s]) => m === mission && s === section);

/** Bank 6's area table at `$9BEF`: 5 bytes an area, byte 0 the background CHR bank (4 KB). */
export const AREA_CHR_TABLE = 0x9bef;
export const areaChr = (k: number) => PRG[prgOf(6, AREA_CHR_TABLE + 5 * k)];

export interface Area {
  k: number;
  mission: number;
  section: number;
  /** The fixed-bank index `y` = mission × 8 + section × 2. */
  y: number;
  map: number;
  bank: number;
  palettes: number;
  chr: number;
  /** Pages per map row (8), rows, and the map's bytes (−1 past its end). */
  rows: number;
  pages: number[];
  pagePalettes: number[];
}

export function area(k: number): Area {
  const [mission, section] = AREAS[k];
  const y = mission * 8 + section * 2;
  const map = fixedWord(0xc000 + y);
  const bank = fixed(0xc01e + y);
  const palettes = fixedWord(0xc03c + y);
  // The map's length: up to the palette bytes that follow it (the tables lie map, palettes, map, …).
  const count = map ? palettes - map : 0;
  const rows = Math.max(1, Math.ceil(count / 8));
  const pages = [...Array(rows * 8)].map((_, i) => (i < count ? fixed(map + i) : -1));
  const pagePalettes = [...Array(rows * 8)].map((_, i) => (i < Math.max(1, count) ? fixed(palettes + i) : -1));
  return { k, mission, section, y, map, bank, palettes, chr: areaChr(k), rows, pages, pagePalettes };
}

export interface Screen {
  bank: number;
  offset: number;
  rows: number;
  attributes: number;
}

export function screen(bank: number, offset: number): Screen {
  return { bank, offset, rows: word(bank, 0x8000 + offset), attributes: word(bank, 0x8002 + offset) };
}

/** The tile at column `c` (0-31), row `r` (0-29, as the row table counts) of a screen. */
export function tileOf(s: Screen, c: number, r: number): number {
  const row = word(s.bank, s.rows + 2 * r);
  return PRG[prgOf(s.bank, row + c)];
}

/**
 * The palette quarter (0-3) of a screen's tile, as `$CA3C`-`$CA93` merge it into the attribute buffer:
 * `$C1BD[r >> 1]` = v gives the byte (v >> 1) + (c >> 2) of the screen's attributes and the half of it
 * (v & 1: the upper nibble, else the lower); bit 1 of the column picks the right pair of bits.
 */
export function quarterOf(s: Screen, c: number, r: number): number {
  const v = fixed(0xc1bd + (r >> 1));
  const b = PRG[prgOf(s.bank, s.attributes + (v >> 1) + (c >> 2))];
  return (b >> ((v & 1 ? 4 : 0) + ((c >> 1) & 1 ? 2 : 0))) & 3;
}

/** The background palette (16 colours) `n` as `$ED38` loads it: `$EECE + 2 n` points at it. */
export function palette(n: number): number[] {
  const p = fixedWord(0xeece + 2 * n);
  return [...Array(16)].map((_, i) => fixed(p + i));
}

/**
 * The world as the camera sees it (STATUS §4): x to the right from the map's left edge, y UP from the
 * bottom of map row 0 (the camera `$DD:$DE` counts up). The tile under world pixel (x, y) and its
 * palette quarter, or −1 off the map. The warehouse's page comes from its stream (special.ts).
 */
export function worldTile(a: Area, x: number, y: number, sp?: { tile(c: number, r: number): number; quarter(c: number, r: number): number }) {
  if (x < 0 || y < 0) return { tile: -1, quarter: 0 };
  const col = x >> 8;
  const row = Math.floor(y / 240);
  const c = (x & 255) >> 3;
  const r = ((y % 240) / 8) | 0;
  if (!a.map) {
    if (col || row || !sp) return { tile: -1, quarter: 0 };
    return { tile: sp.tile(c, r), quarter: sp.quarter(c, r) };
  }
  if (col > 7) return { tile: -1, quarter: 0 };
  const p = a.pages[row * 8 + col];
  if (p === undefined || p < 0) return { tile: -1, quarter: 0 };
  const s = screen(a.bank, p);
  return { tile: tileOf(s, c, r), quarter: quarterOf(s, c, r) };
}
