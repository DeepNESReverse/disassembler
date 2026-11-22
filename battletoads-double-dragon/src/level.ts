/**
 * Where a level's background lies in the cartridge (STATUS §4), as the game's column builder reads it
 * (bank 5, `$A0BC`-`$A12A`, the map pointer from `$A305`):
 *
 * - `$10` picks the map (the level's own number, not the area's: level 1 is map 3, level 2 map 5, …).
 *   Bank 5's tables, 13 entries each: the map `$A4D5`/`$A4E2`, the blocks' tiles `$A4A1`/`$A4AE` (16
 *   bytes a block, 4 × 4 tiles, row by row), the blocks' attributes `$A4BB`/`$A4C8` (a byte a block:
 *   the four 16-px quarters' palettes as a PPU attribute byte). All three lie in bank 5, but map 4's
 *   map is `$0600` in RAM (the space flight's, built by the game).
 * - The map is a byte a 32-px block (its block number), row by row, `$BE` blocks a row. `$BE` is the
 *   area record's fifth byte (bank 6, `$A19A` + `$A0EC[area]`, 9 bytes: camera x `$8E:$8D`, camera y
 *   `$90:$8F`, the width, the palette set, …).
 * - The rows: up to the next table (the tiles follow the map in every level but 4).
 */
import { romFile } from './rom.ts';

const file = romFile();
export const PRG = file.subarray(16, 16 + file[4] * 0x4000);
/** A CPU address in 32 KB bank `bank` (AxROM) as a PRG offset. */
export const prgOf = (bank: number, a: number) => bank * 0x8000 + (a - 0x8000);
const b5 = (a: number) => PRG[prgOf(5, a)];
const b6 = (a: number) => PRG[prgOf(6, a)];
const word5 = (lo: number, hi: number, i: number) => b5(lo + i) | (b5(hi + i) << 8);

/** The area record (bank 6, `$A19A` + `$A0EC[area]`). */
export interface Area {
  area: number;
  /** The camera's start: x `$8E:$8D`, y `$90:$8F` (signed). */
  x: number;
  y: number;
  /** `$BE`: blocks a map row. */
  width: number;
  /** The record's bytes 5-8 as they are (5: the palette set given to `$A0C0`; 7, 8: banks/flags). */
  rest: number[];
}

export function area(n: number): Area {
  const o = 0xa19a + b6(0xa0ec + n);
  const r = [...Array(9)].map((_, k) => b6(o + k));
  const y = (r[2] << 8) | r[3];
  return { area: n, x: (r[0] << 8) | r[1], y: y >= 0x8000 ? y - 0x10000 : y, width: r[4], rest: r.slice(5) };
}

export interface Level {
  /** The game's level (its cards, "LEVEL 5-1"). */
  level: number;
  /** `$10` while it plays (STATUS §2). */
  map: number;
  /** `$15` while it plays, in the run's order. */
  areas: number[];
  name: string;
}

export const LEVELS: Level[] = [
  { level: 1, map: 3, areas: [4, 5], name: 'The hull' },
  { level: 2, map: 5, areas: [8, 9, 10], name: 'The corridors' },
  { level: 3, map: 2, areas: [1, 2, 3], name: 'The shaft' },
  { level: 4, map: 4, areas: [6, 7], name: 'The space flight' },
  { level: 5, map: 8, areas: [11, 12], name: 'The cylinder' },
  { level: 6, map: 9, areas: [13], name: 'The red brick' },
  { level: 7, map: 6, areas: [14], name: 'The Dark Queen' },
];

export interface MapData {
  map: number;
  /** CPU addresses in bank 5 (`mapAt` < `$8000`: RAM). */
  mapAt: number;
  tilesAt: number;
  attrAt: number;
  width: number;
  rows: number;
  /** Block numbers, row by row (from the cartridge; empty for a map in RAM). */
  blocks: Uint8Array;
}

export function mapData(map: number, width: number, rows?: number): MapData {
  const mapAt = word5(0xa4d5, 0xa4e2, map);
  const tilesAt = word5(0xa4a1, 0xa4ae, map);
  const attrAt = word5(0xa4bb, 0xa4c8, map);
  const n = rows ?? (mapAt >= 0x8000 && tilesAt > mapAt ? Math.floor((tilesAt - mapAt) / width) : 0);
  const blocks = mapAt >= 0x8000 ? PRG.slice(prgOf(5, mapAt), prgOf(5, mapAt) + n * width) : new Uint8Array(0);
  return { map, mapAt, tilesAt, attrAt, width, rows: n, blocks };
}

/** The tile number and palette of map tile (tx, ty) (8-px units), from a block grid. */
export function tileAt(d: MapData, blocks: Uint8Array, tx: number, ty: number): { tile: number; palette: number } {
  const b = blocks[(ty >> 2) * d.width + (tx >> 2)];
  const tile = PRG[prgOf(5, d.tilesAt) + b * 16 + (ty & 3) * 4 + (tx & 3)];
  const attr = PRG[prgOf(5, d.attrAt) + b];
  const palette = (attr >> (((ty & 2) << 1) | (tx & 2))) & 3;
  return { tile, palette };
}

/**
 * The map index of world block (bx, by) of a map, as the column builder (`$A305`) finds it: the index
 * is bx + width × by. Row -1 (the builder's row − 1 below 0) is the bytes just before the map.
 * Map 2 (level 3) is paged (`$AFAC`, `$9EE0`): the world is cut into 256 × 256 pages, and page
 * (x >> 8, y >> 8) (each mod 16, y taken 32 px down as the builder has it) is the map's page
 * `$F0F5[16 × py + px]` (bank 5): 8 blocks across, 8 rows, at index 64 × page.
 */
export function storageIndex(d: MapData, bx: number, by: number): number {
  if (d.map === 2) {
    const yb = by * 32 + 32;
    const px = (bx >> 3) & 15;
    const py = (yb >> 8) & 15;
    const page = PRG[prgOf(5, 0xf0f5) + py * 16 + px];
    const row = ((page * 256 + (yb & 255)) >> 5) - 1;
    return row * d.width + (bx & 7);
  }
  return by * d.width + bx;
}
