/**
 * Thexder's levels as the cartridge keeps them (STATUS §2).
 *
 * - Five maps ($72 = 0-4), each 256 columns × 60 rows of 2-bit cells: a column is 15 bytes, four
 *   cells a byte from the top bit pair down, the map at PRG $B4C0 + map × $F00 (table $822C; the
 *   column pointer is made by $8173: column × 15 + base).
 * - A cell is one 8×8 background tile: 0 is empty ($94), 1-3 are the three tiles of the level's
 *   look — `$74` (the level number, 1 on) mod 9 picks three bytes of the table at $9E96 ($9E73).
 * - After map 4 the game goes back to map 0 (with `$73` + 1, up to 7, then 5: $85DB).
 */
import { romFile } from './rom.ts';

export const COLUMNS = 256;
export const ROWS = 60;
export const MAPS = 5;
const prg = romFile().subarray(16, 16 + 0x8000);
const cpu = (a: number) => prg[a - 0x8000];

export function mapBase(map: number): number {
  return cpu(0x822c + map * 2) | (cpu(0x822d + map * 2) << 8);
}

/** The map's cells, `cells[row * 256 + column]` = 0-3. */
export function mapCells(map: number): Uint8Array {
  const out = new Uint8Array(COLUMNS * ROWS);
  const base = mapBase(map);
  for (let c = 0; c < COLUMNS; c++)
    for (let b = 0; b < 15; b++) {
      const v = cpu(base + c * 15 + b);
      for (let k = 0; k < 4; k++) out[(b * 4 + k) * COLUMNS + c] = (v >> (6 - 2 * k)) & 3;
    }
  return out;
}

/** The four tiles cells 0-3 are drawn with on level `level` (the game's $74, 1 on). */
export function levelTiles(level: number): number[] {
  const y = (level % 9) * 3;
  return [0x94, cpu(0x9e96 + y), cpu(0x9e97 + y), cpu(0x9e98 + y)];
}

/** Which map level `level` plays: 1 → 0, … 5 → 4, 6 → 0 again. */
export const levelMap = (level: number) => (level - 1) % MAPS;
