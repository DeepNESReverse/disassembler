/**
 * Draws a map whole: `node … src/render.ts [level …]` → out/levels/<level>.png (2048 × 480).
 * The background pattern table is the one the game plays with ($1000, PPUCTRL $90) and the colours
 * its play palette (0F 12 16 31, the same in all four background palettes: STATUS §3).
 */
import { writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { romFile } from './rom.ts';
import { COLUMNS, ROWS, levelMap, levelTiles, mapCells } from './level.ts';

const rom = romFile();
export const CHR = rom.subarray(16 + 0x8000, 16 + 0xa000);
export const PALETTE = [0x0f, 0x12, 0x16, 0x31];

export function drawTile(px: Uint32Array | number[], stride: number, tile: number, x0: number, y0: number, pal = PALETTE) {
  const base = 0x1000 + tile * 16;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const c = ((CHR[base + y] >> (7 - x)) & 1) | (((CHR[base + y + 8] >> (7 - x)) & 1) << 1);
      px[(y0 + y) * stride + x0 + x] = NES_RGB[pal[c]];
    }
}

export function renderLevel(level: number): Uint32Array {
  const cells = mapCells(levelMap(level));
  const tiles = levelTiles(level);
  const px = new Uint32Array(COLUMNS * 8 * ROWS * 8);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLUMNS; c++) drawTile(px, COLUMNS * 8, tiles[cells[r * COLUMNS + c]], c * 8, r * 8);
  return px;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const levels = process.argv.slice(2).map(Number);
  for (const level of levels.length ? levels : [1, 2, 3, 4, 5]) {
    writeFileSync(`out/levels/${String(level).padStart(2, '0')}.png`, encodePng(renderLevel(level), COLUMNS * 8, ROWS * 8));
    console.log(`level ${level}: map ${levelMap(level)}, tiles ${levelTiles(level).map((t) => t.toString(16)).join(' ')}`);
  }
}
