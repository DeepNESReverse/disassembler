/**
 * Every level drawn whole from the cartridge (level.ts) -> out/levels/<n>.png: the 8 × 6 grid of
 * rooms, each 256 × 240 as the screen shows it (a room's bottom 16 px are never drawn, level.ts
 * ROOM_H), with the level's background pattern table and palette as the game leaves them in the PPU
 * (level-chr.ts). Empty grid cells stay transparent.
 *   node --experimental-strip-types --no-warnings src/render.ts [level …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { level, mapTile, COLS, ROWS, LEVELS, ROOM_H, type Level } from './level.ts';
import { levelChr } from './level-chr.ts';

/** Pixels of a level (0xRRGGBB, -1 = empty cell): 8 × 256 by 6 × 240. */
export function renderLevel(lv: Level): { rgba: Int32Array; width: number; height: number } {
  const width = COLS * 256;
  const height = ROWS * ROOM_H;
  const rgba = new Int32Array(width * height).fill(-1);
  const { chr, pal } = levelChr(lv.l);
  for (let ty = 0; ty < height / 8; ty++)
    for (let tx = 0; tx < width / 8; tx++) {
      const t = mapTile(lv, tx, ty);
      if (!t || !t.room) continue;
      const at = t.tile * 16;
      for (let y = 0; y < 8; y++) {
        const lo = chr[at + y];
        const hi = chr[at + y + 8];
        for (let c = 0; c < 8; c++) {
          const v = ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1);
          rgba[(ty * 8 + y) * width + tx * 8 + c] = NES_RGB[pal[v ? t.palette * 4 + v : 0] & 0x3f];
        }
      }
    }
  return { rgba, width, height };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = new Set(process.argv.slice(2).map(Number));
  mkdirSync('out/levels', { recursive: true });
  for (let l = 0; l < LEVELS; l++) {
    if (want.size && !want.has(l)) continue;
    const lv = level(l);
    const { rgba, width, height } = renderLevel(lv);
    writeFileSync(`out/levels/${l}.png`, encodePng(rgba, width, height, 1));
    console.log(`level ${l} ${lv.name}: ${width} × ${height}, ${lv.grid.filter((r) => r).length} rooms`);
  }
}
