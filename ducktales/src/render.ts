/**
 * Every level drawn whole from the cartridge (level.ts) -> out/levels/<n>.png: the grid of rooms,
 * each 256 × 240, with the level's background palette (`$DA34 + 16 L`, `$D9F7`: the run keeps it in
 * every room but for fades, src/experiments/bg-palettes.ts) and the pattern table its CHR list loads
 * (level.ts bgChr). Empty grid cells stay transparent.
 *   node --experimental-strip-types --no-warnings src/render.ts [level …]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { encodePng } from '../libs/nes/src/png.ts';
import { NES_RGB } from '../libs/nes/src/palette.ts';
import { bgChr, fixed, level, LEVELS, tileOfRoom, type Level } from './level.ts';

/** Level `l`'s background palette (16 NES colour indices). */
export const bgPalette = (l: number) => Array.from({ length: 16 }, (_, i) => fixed(0xda34 + 16 * l + i));

export type Swapper = (room: number, mPlace: number, q: number) => number | undefined;

/** Pixels of a level (0xRRGGBB, -1 = empty cell): cols × 256 by rows × 240. */
export function renderLevel(lv: Level, swap?: Swapper): { rgba: Int32Array; width: number; height: number } {
  const width = lv.cols * 256;
  const height = lv.rows * 240;
  const rgba = new Int32Array(width * height).fill(-1);
  const pal = bgPalette(lv.l);
  const chr = bgChr(lv.l);
  for (let cell = 0; cell < lv.grid.length; cell++) {
    const r = lv.grid[cell];
    if (r < 0) continue;
    const ox = (cell % lv.cols) * 256;
    const oy = Math.floor(cell / lv.cols) * 240;
    for (let ty = 0; ty < 30; ty++)
      for (let tx = 0; tx < 32; tx++) {
        const t = tileOfRoom(lv.set, r, tx, ty, swap ? (p, q) => swap(r, p, q) : undefined);
        const at = t.tile * 16;
        for (let y = 0; y < 8; y++) {
          const lo = chr[at + y];
          const hi = chr[at + y + 8];
          for (let c = 0; c < 8; c++) {
            const v = ((lo >> (7 - c)) & 1) | (((hi >> (7 - c)) & 1) << 1);
            rgba[(oy + ty * 8 + y) * width + ox + tx * 8 + c] = NES_RGB[pal[v ? t.palette * 4 + v : 0] & 0x3f];
          }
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
    console.log(`level ${l} ${lv.name}: ${width} × ${height}, ${lv.grid.filter((r) => r >= 0).length} rooms`);
  }
}
